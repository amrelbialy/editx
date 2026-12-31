import type { BlockStore } from "./block-store";

export const BLOCK_CAPABILITIES = [
  "selectable",
  "movable",
  "resizable",
  "rotatable",
  "deletable",
  "duplicatable",
  "textEditable",
  "contentReplaceable",
  "styleEditable",
] as const;

export type BlockCapability = (typeof BLOCK_CAPABILITIES)[number];
type BasicBlockCapability =
  | "selectable"
  | "movable"
  | "resizable"
  | "rotatable"
  | "deletable"
  | "duplicatable";
type AuthoredBlockCapability = Exclude<BlockCapability, BasicBlockCapability>;
export type BlockCapabilities = Record<BasicBlockCapability, boolean> &
  Partial<Record<AuthoredBlockCapability, boolean>>;
export type ResolvedBlockCapabilities = Record<BlockCapability, boolean>;
export type BlockCapabilitiesUpdate = Partial<ResolvedBlockCapabilities>;
export type BlockCapabilityErrorCode = "BLOCK_NOT_FOUND" | "CAPABILITY_DISABLED";

export class BlockCapabilityError extends Error {
  constructor(
    readonly code: BlockCapabilityErrorCode,
    readonly blockId: number,
    readonly blockedBy: number,
    readonly capability: BlockCapability,
  ) {
    super(
      code === "BLOCK_NOT_FOUND"
        ? `Block ${blockId} not found`
        : `Block ${blockId} is blocked from ${capability} by block ${blockedBy}`,
    );
    this.name = "BlockCapabilityError";
  }
}

export const capabilityKey = (capability: BlockCapability): string => `capability/${capability}`;
const capabilityEntries = BLOCK_CAPABILITIES.map(
  (capability) => [capability, capabilityKey(capability)] as const,
);

export function getCapabilities(store: BlockStore, blockId: number): ResolvedBlockCapabilities {
  assertBlockExists(store, blockId, "selectable");
  const result = allCapabilities();
  for (const [capability, key] of capabilityEntries) {
    result[capability] = store.getProperty(blockId, key) !== false;
  }
  return result;
}

export function getEffectiveCapabilities(
  store: BlockStore,
  blockId: number,
): ResolvedBlockCapabilities {
  assertBlockExists(store, blockId, "selectable");
  const result = allCapabilities();
  for (const id of capabilityAncestry(store, blockId)) {
    const properties = store.get(id)?.properties;
    for (const [capability, key] of capabilityEntries) {
      if (properties?.[key] === false) result[capability] = false;
    }
  }
  return result;
}

function allCapabilities(): ResolvedBlockCapabilities {
  return {
    selectable: true,
    movable: true,
    resizable: true,
    rotatable: true,
    deletable: true,
    duplicatable: true,
    textEditable: true,
    contentReplaceable: true,
    styleEditable: true,
  };
}

export function isBlockCapability(value: string): value is BlockCapability {
  return (BLOCK_CAPABILITIES as readonly string[]).includes(value);
}

export function assertCapabilityUpdate(update: Readonly<BlockCapabilitiesUpdate>): void {
  for (const [key, value] of Object.entries(update)) {
    if (!isBlockCapability(key) || typeof value !== "boolean") {
      throw new TypeError(`Invalid block capability update: ${key}`);
    }
  }
}

export function assertCapability(
  store: BlockStore,
  blockId: number,
  capability: BlockCapability,
): void {
  assertBlockExists(store, blockId, capability);
  for (const id of capabilityAncestry(store, blockId)) {
    if (store.getProperty(id, capabilityKey(capability)) === false) {
      throw new BlockCapabilityError("CAPABILITY_DISABLED", blockId, id, capability);
    }
  }
}

export function assertSubtreeCapability(
  store: BlockStore,
  blockId: number,
  capability: "deletable" | "duplicatable",
): void {
  const visit = (id: number): void => {
    assertCapability(store, id, capability);
    const block = store.get(id)!;
    if (block.shapeId !== null) visit(block.shapeId);
    if (block.fillId !== null) visit(block.fillId);
    for (const effectId of block.effectIds) visit(effectId);
    for (const childId of block.children) visit(childId);
  };
  visit(blockId);
}

function capabilityAncestry(store: BlockStore, blockId: number): number[] {
  const result: number[] = [];
  const seen = new Set<number>();
  let current: number | null = blockId;
  while (current !== null && !seen.has(current)) {
    seen.add(current);
    result.push(current);
    const block = store.get(current);
    const type = block?.type;
    const owner: number | null =
      type === "fill" || type === "shape" || type === "effect"
        ? store.findSubBlockOwner(current)
        : null;
    current = owner ?? block?.parentId ?? null;
  }
  return result;
}

function assertBlockExists(store: BlockStore, blockId: number, capability: BlockCapability): void {
  if (!store.exists(blockId)) {
    throw new BlockCapabilityError("BLOCK_NOT_FOUND", blockId, blockId, capability);
  }
}
