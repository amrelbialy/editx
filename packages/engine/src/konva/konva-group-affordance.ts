import Konva from "konva";

export interface GroupContextVisualDeps {
  stack: readonly number[];
  nodeMap: Map<number, Konva.Node>;
  contentLayer: Konva.Container;
  outline: Konva.Rect;
  interactionEnabled?: boolean;
  canMove?: (blockId: number) => boolean;
  getSelectedBlockIds?: () => readonly number[];
  refreshDraggability?: boolean;
}

/**
 * Apply the active group-context affordance to the content layer:
 * - only DIRECT children of the active container are draggable,
 * - a dashed outline is drawn around the active group (hidden at top level).
 */
export function applyGroupContext(deps: GroupContextVisualDeps): void {
  const {
    stack,
    nodeMap,
    contentLayer,
    outline,
    interactionEnabled = true,
    canMove = () => true,
    getSelectedBlockIds = () => [],
    refreshDraggability = true,
  } = deps;
  const activeId = stack.length > 0 ? stack[stack.length - 1] : null;
  const activeNode = activeId != null ? (nodeMap.get(activeId) ?? null) : null;
  const activeContainer: Konva.Node = activeNode ?? (contentLayer as unknown as Konva.Node);
  if (refreshDraggability) {
    const selectedIds = getSelectedBlockIds();
    const blockedSelection =
      selectedIds.length > 1 && selectedIds.some((blockId) => !canMove(blockId))
        ? new Set(selectedIds)
        : undefined;

    for (const node of nodeMap.values()) {
      if (node.getAttr("isPage")) continue;
      const parent = node.getParent();
      const topLevelPageChild =
        activeId === null && typeof parent?.getAttr("pageViewPageId") === "number";
      const blockId = node.getAttr("blockId");
      const enabled =
        interactionEnabled &&
        (parent === activeContainer || topLevelPageChild) &&
        (typeof blockId !== "number" || (!blockedSelection?.has(blockId) && canMove(blockId)));
      if (node.draggable() !== enabled) node.draggable(enabled);
    }
  }

  if (activeNode) {
    const rect = activeNode.getClientRect({ relativeTo: contentLayer as Konva.Container });
    outline.setAttrs({
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      visible: true,
    });
    outline.moveToTop();
  } else {
    outline.visible(false);
  }
}

/** Create the reusable dashed outline rect for the active-group affordance. */
export function createGroupOutline(): Konva.Rect {
  return new Konva.Rect({
    stroke: "#4971FF",
    strokeWidth: 1,
    dash: [6, 4],
    listening: false,
    visible: false,
    strokeScaleEnabled: false,
  });
}
