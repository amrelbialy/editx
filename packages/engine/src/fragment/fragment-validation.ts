import type { BlockData } from "../block/block.types";
import { readDocumentBlocks } from "../document-block-validation";
import { validateBlockGraph } from "../document-graph-validation";
import {
  hasOwn,
  isBlockId,
  isFiniteNumber,
  isRecord,
  ValidationContext,
} from "../document-validation-context";
import {
  EDITX_FRAGMENT_KIND,
  EDITX_FRAGMENT_SCHEMA_VERSION,
  type EditxFragment,
  type FragmentFrame,
  type FragmentTargetFrame,
} from "./fragment-types";

export function validateFrame(frame: unknown, path = "referenceFrame"): FragmentFrame {
  const context = new ValidationContext();
  if (!isRecord(frame)) {
    context.at(path).fail("INVALID_FIELD", "Frame must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid frame");
  }
  for (const key of ["width", "height"] as const) {
    if (!context.at(path).field(frame, key, isFiniteNumber, `${key} must be finite`)) continue;
    if ((frame[key] as number) <= 0)
      context.at(path).at(key).fail("INVALID_FIELD", `${key} must be positive`);
  }
  context.throwIfInvalid();
  return { width: frame.width as number, height: frame.height as number };
}

export function validateTargetFrame(frame: unknown): FragmentTargetFrame {
  const size = validateFrame(frame, "target.frame");
  const context = new ValidationContext();
  if (!isRecord(frame)) throw new TypeError("Invalid target frame");
  for (const key of ["x", "y"] as const)
    context.at("target").at("frame").field(frame, key, isFiniteNumber, `${key} must be finite`);
  context.throwIfInvalid();
  return { ...size, x: frame.x as number, y: frame.y as number };
}

export function parseFragment(value: unknown): EditxFragment {
  let payload: unknown = value;
  if (typeof value === "string") {
    try {
      payload = JSON.parse(value);
    } catch {
      throw new TypeError("Fragment JSON is invalid");
    }
  }
  const context = new ValidationContext();
  if (!isRecord(payload)) {
    context.fail("INVALID_FIELD", "Fragment must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid fragment");
  }
  if (!hasOwn(payload, "kind")) context.at("kind").fail("MISSING_FIELD", "Kind is required");
  else if (payload.kind !== EDITX_FRAGMENT_KIND)
    context.at("kind").fail("UNSUPPORTED_KIND", "Unsupported fragment kind");
  if (!hasOwn(payload, "schemaVersion"))
    context.at("schemaVersion").fail("MISSING_FIELD", "Schema version is required");
  else if (payload.schemaVersion !== EDITX_FRAGMENT_SCHEMA_VERSION)
    context.at("schemaVersion").fail("UNSUPPORTED_VERSION", "Unsupported fragment schema version");
  context.throwIfInvalid();

  const referenceFrame = validateFrame(payload.referenceFrame);
  const blocks = readDocumentBlocks(payload.blocks, context.at("blocks"));
  validateBlockGraph(blocks, context.at("blocks"));
  const rootIds = readRootIds(payload.rootIds, context.at("rootIds"));
  validateFragmentGraph(blocks, rootIds, context);
  context.throwIfInvalid();
  return structuredClone({
    kind: EDITX_FRAGMENT_KIND,
    schemaVersion: EDITX_FRAGMENT_SCHEMA_VERSION,
    referenceFrame,
    rootIds,
    blocks,
  });
}

function readRootIds(value: unknown, context: ValidationContext): number[] {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "rootIds must be a non-empty array");
    return [];
  }
  if (value.length === 0) context.fail("INVALID_FIELD", "rootIds must not be empty");
  const roots: number[] = [];
  const seen = new Set<number>();
  value.forEach((id, index) => {
    if (!isBlockId(id)) context.at(index).fail("INVALID_FIELD", "Root must be a block ID");
    else if (seen.has(id)) context.at(index).fail("INVALID_FIELD", "Root IDs must be unique");
    else {
      roots.push(id);
      seen.add(id);
    }
  });
  return roots;
}

function validateFragmentGraph(
  blocks: BlockData[],
  rootIds: number[],
  context: ValidationContext,
): void {
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const reachable = new Set<number>();
  const inbound = new Map<number, number>();
  const visit = (id: number): void => {
    if (reachable.has(id)) return;
    const block = byId.get(id);
    if (!block) return;
    reachable.add(id);
    for (const ref of [
      ...block.children,
      ...block.effectIds,
      ...(block.shapeId === null ? [] : [block.shapeId]),
      ...(block.fillId === null ? [] : [block.fillId]),
    ]) {
      inbound.set(ref, (inbound.get(ref) ?? 0) + 1);
      visit(ref);
    }
  };
  for (const [index, rootId] of rootIds.entries()) {
    const root = byId.get(rootId);
    if (!root)
      context.at("rootIds").at(index).fail("MISSING_BLOCK_REFERENCE", `Missing root ${rootId}`);
    else if (root.parentId !== null)
      context.at("rootIds").at(index).fail("INVALID_BLOCK_OWNERSHIP", "Root must be detached");
    else if (root.type === "shape" || root.type === "fill" || root.type === "effect")
      context
        .at("rootIds")
        .at(index)
        .fail("INVALID_BLOCK_OWNERSHIP", "Resource blocks cannot be fragment roots");
    visit(rootId);
  }
  blocks.forEach((block, index) => {
    if (block.type === "scene" || block.type === "page")
      context
        .at("blocks")
        .at(index, block.id)
        .at("type")
        .fail("INVALID_BLOCK_TYPE", "Fragments cannot contain scene or page blocks");
    if (!reachable.has(block.id))
      context
        .at("blocks")
        .at(index, block.id)
        .fail("INVALID_BLOCK_OWNERSHIP", "Block is not reachable from a fragment root");
    const expectedInbound = rootIds.includes(block.id) ? 0 : 1;
    if ((inbound.get(block.id) ?? 0) !== expectedInbound)
      context
        .at("blocks")
        .at(index, block.id)
        .fail("INVALID_BLOCK_OWNERSHIP", "Every non-root block must have exactly one owner");
  });
}
