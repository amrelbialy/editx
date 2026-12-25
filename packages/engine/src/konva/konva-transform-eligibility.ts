import type { BlockCapabilities, BlockData } from "../block";

type BlockResolver = (id: number) => BlockData | undefined;
type CapabilityResolver = (id: number) => BlockCapabilities | undefined;

export function canResizeSelection(
  blockIds: readonly number[],
  resolveBlock?: BlockResolver,
  resolveCapabilities?: CapabilityResolver,
): boolean {
  const visiting = new Set<number>();
  const canResizeTree = (blockId: number, mustMove: boolean): boolean => {
    if (visiting.has(blockId)) return false;
    visiting.add(blockId);
    const capabilities = resolveCapabilities?.(blockId);
    if (capabilities?.resizable === false || (mustMove && capabilities?.movable === false)) {
      return false;
    }
    const block = resolveBlock?.(blockId);
    const allowed =
      block?.type !== "group" ||
      block.children.every((childId) => canResizeTree(childId, true));
    visiting.delete(blockId);
    return allowed;
  };

  return (
    blockIds.length > 0 &&
    blockIds.every((blockId) => canResizeTree(blockId, false))
  );
}
