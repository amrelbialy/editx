import Konva from "konva";

export interface GroupContextVisualDeps {
  stack: readonly number[];
  nodeMap: Map<number, Konva.Node>;
  contentLayer: Konva.Container;
  outline: Konva.Rect;
  interactionEnabled?: boolean;
  canMove?: (blockId: number) => boolean;
  getSelectedBlockIds?: () => number[];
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
  } = deps;
  const activeId = stack.length > 0 ? stack[stack.length - 1] : null;
  const activeNode = activeId != null ? (nodeMap.get(activeId) ?? null) : null;
  const activeContainer: Konva.Node = activeNode ?? (contentLayer as unknown as Konva.Node);
  const selectedIds = getSelectedBlockIds();
  const selectedCanMove =
    selectedIds.length < 2 || selectedIds.every((blockId) => canMove(blockId));

  for (const node of nodeMap.values()) {
    if (node.getAttr("isPage")) continue;
    const parent = node.getParent();
    const topLevelPageChild =
      activeId === null && typeof parent?.getAttr("pageViewPageId") === "number";
    const blockId = node.getAttr("blockId");
    const selectionAllowsMove =
      typeof blockId !== "number" ||
      !selectedIds.includes(blockId) ||
      selectedIds.length < 2 ||
      selectedCanMove;
    node.draggable(
      (typeof blockId !== "number" || canMove(blockId)) &&
        interactionEnabled &&
        selectionAllowsMove &&
        (parent === activeContainer || topLevelPageChild),
    );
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
