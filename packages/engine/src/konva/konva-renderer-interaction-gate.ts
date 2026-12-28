import type { BlockData } from "../block/block.types";
import type { KonvaRendererContext } from "./konva-renderer-context";

export function setCanvasInteractionEnabled(
  context: KonvaRendererContext,
  enabled: boolean,
  syncBlock: (id: number, block: BlockData) => void,
  refreshGroupContext: () => void,
): void {
  context.canvasInteractionEnabled = enabled;
  if (!enabled) {
    context.stage?.stopDrag();
    context.transformer?.stopTransform();
    context.selectionRect?.visible(false);
    context.hoverOutline?.hide();
    context.transformer?.nodes([]);
    for (const id of context.nodeMap.keys()) {
      const block = context.callbacks.resolveBlock?.(id);
      if (block) syncBlock(id, block);
    }
  }
  refreshGroupContext();
  context.contentLayer?.batchDraw();
  context.uiLayer?.batchDraw();
}
