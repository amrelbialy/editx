import type { BlockData } from "../block/block.types";
import type { BlockStore } from "../block/block-store";
import type { Patch } from "../history-manager";

export class InsertFragmentCommand {
  readonly idMap = new Map<number, number>();
  readonly rootIds: number[] = [];

  constructor(
    private readonly store: BlockStore,
    private readonly parentId: number,
    private readonly blocks: readonly BlockData[],
    private readonly sourceRootIds: readonly number[],
  ) {}

  do(): Patch[] {
    const parentBefore = this.store.snapshot(this.parentId);
    if (!parentBefore) throw new Error(`Target parent ${this.parentId} not found`);
    for (const block of this.blocks)
      this.idMap.set(block.id, this.store.create(block.type, block.kind));
    const remap = (id: number): number => {
      const mapped = this.idMap.get(id);
      if (mapped === undefined) throw new Error(`Fragment reference ${id} is not closed`);
      return mapped;
    };
    const sourceRoots = new Set(this.sourceRootIds);
    for (const block of this.blocks) {
      this.store.restore({
        ...structuredClone(block),
        id: remap(block.id),
        parentId: sourceRoots.has(block.id)
          ? this.parentId
          : block.parentId === null
            ? null
            : remap(block.parentId),
        children: block.children.map(remap),
        effectIds: block.effectIds.map(remap),
        shapeId: block.shapeId === null ? null : remap(block.shapeId),
        fillId: block.fillId === null ? null : remap(block.fillId),
      });
    }
    this.rootIds.push(...this.sourceRootIds.map(remap));
    this.store.restore({
      ...parentBefore,
      children: [...parentBefore.children, ...this.rootIds],
    });
    return [
      { id: this.parentId, before: parentBefore, after: this.store.snapshot(this.parentId) },
      ...[...this.idMap.values()].map((id) => ({
        id,
        before: null,
        after: this.store.snapshot(id),
      })),
    ];
  }
}
