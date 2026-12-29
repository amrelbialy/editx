import type { BlockData } from "../block/block.types";
import type { EngineCore } from "../engine-core";
import { scaleFragmentBlock } from "./fragment-scaling";
import {
  EDITX_FRAGMENT_KIND,
  EDITX_FRAGMENT_SCHEMA_VERSION,
  type EditxFragment,
  type FragmentCreateOptions,
  type FragmentInsertOptions,
  type FragmentInsertResult,
} from "./fragment-types";
import { parseFragment, validateFrame, validateTargetFrame } from "./fragment-validation";
import { InsertFragmentCommand } from "./insert-fragment-command";

export class FragmentAPI {
  constructor(private readonly engine: EngineCore) {}

  create(rootIds: readonly number[], options: FragmentCreateOptions): EditxFragment {
    const referenceFrame = validateFrame(options.referenceFrame);
    if (rootIds.length === 0) throw new Error("Fragment requires at least one root");
    if (new Set(rootIds).size !== rootIds.length)
      throw new Error("Fragment root IDs must be unique");
    const store = this.engine._getBlockStore();
    const roots = new Set(rootIds);
    const blocks = new Map<number, BlockData>();
    const visiting = new Set<number>();
    const visit = (id: number): void => {
      if (visiting.has(id)) throw new Error(`Cyclic block graph at ${id}`);
      if (blocks.has(id)) return;
      const snapshot = store.snapshot(id);
      if (!snapshot) throw new Error(`Block ${id} not found`);
      if (snapshot.type === "scene" || snapshot.type === "page")
        throw new Error("Fragments cannot contain scene or page blocks");
      visiting.add(id);
      blocks.set(id, roots.has(id) ? { ...snapshot, parentId: null } : snapshot);
      for (const ref of references(snapshot)) visit(ref);
      visiting.delete(id);
    };
    for (const rootId of rootIds) visit(rootId);
    for (const rootId of rootIds) {
      let parentId = store.getParent(rootId);
      while (parentId !== null) {
        if (roots.has(parentId)) throw new Error("Fragment roots cannot contain one another");
        parentId = store.getParent(parentId);
      }
    }
    return parseFragment({
      kind: EDITX_FRAGMENT_KIND,
      schemaVersion: EDITX_FRAGMENT_SCHEMA_VERSION,
      referenceFrame,
      rootIds: [...rootIds],
      blocks: [...blocks.values()],
    });
  }

  parse(value: unknown): EditxFragment {
    return parseFragment(value);
  }

  insert(value: EditxFragment, options: FragmentInsertOptions): FragmentInsertResult {
    const fragment = parseFragment(value);
    const frame = validateTargetFrame(options.target.frame);
    const store = this.engine._getBlockStore();
    const parent = store.snapshot(options.target.parentId);
    if (!parent) throw new Error(`Target parent ${options.target.parentId} not found`);
    if (parent.type !== "page" && parent.type !== "group")
      throw new Error("Fragment target parent must be a page or group");
    const scaleX = frame.width / fragment.referenceFrame.width;
    const scaleY = frame.height / fragment.referenceFrame.height;
    const styleScale =
      Math.min(frame.width, frame.height) /
      Math.min(fragment.referenceFrame.width, fragment.referenceFrame.height);
    const roots = new Set(fragment.rootIds);
    const blocks = fragment.blocks.map((block) =>
      scaleFragmentBlock(
        structuredClone(block) as BlockData,
        roots.has(block.id),
        scaleX,
        scaleY,
        styleScale,
        frame,
      ),
    );
    const command = new InsertFragmentCommand(store, parent.id, blocks, fragment.rootIds);
    this.engine.exec(command);
    return { rootIds: [...command.rootIds], idMap: new Map(command.idMap) };
  }
}

function references(block: BlockData): number[] {
  return [
    ...block.children,
    ...block.effectIds,
    ...(block.shapeId === null ? [] : [block.shapeId]),
    ...(block.fillId === null ? [] : [block.fillId]),
  ];
}
