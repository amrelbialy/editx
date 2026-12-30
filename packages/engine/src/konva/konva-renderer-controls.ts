import Konva from "konva";
import type { ImageFillCrop } from "../editor-types";
import type { CropRect } from "../utils/crop-math";
import { clearCropOverlayFlags, expandPageNodeForCrop } from "./konva-crop-helpers";
import type { KonvaRendererBlocks } from "./konva-renderer-blocks";
import type { KonvaRendererContext } from "./konva-renderer-context";
import { showSourceCropPreview } from "./konva-source-crop-preview";

export class KonvaRendererControls {
  constructor(
    private readonly context: KonvaRendererContext,
    private readonly blocks: KonvaRendererBlocks,
  ) {}

  setZoom(zoom: number, animate = false): void {
    this.context.camera.setZoom(zoom, animate);
  }

  getZoom(): number {
    return this.context.camera.getZoom();
  }

  panTo(x: number, y: number): void {
    this.context.camera.panTo(x, y);
  }

  getPan(): { x: number; y: number } {
    return this.context.camera.getPan();
  }

  fitToScreen(opts: { width: number; height: number; padding: number }, animate = false): void {
    if (!this.context.stage) return;
    this.context.camera.fitToScreen(opts, animate);
  }

  centerOnRect(
    rect: { x: number; y: number; width: number; height: number },
    animate = false,
  ): void {
    if (!this.context.stage) return;
    this.context.camera.centerOnRect(rect, animate);
  }

  fitToRect(
    rect: { x: number; y: number; width: number; height: number },
    padding = 24,
    animate = false,
  ): void {
    if (!this.context.stage) return;
    if (this.context.sourceImageCropPreview) return;
    const offset =
      this.context.cropOverlay?.isVisible() && !this.context.cropOverlay.isBlockMode()
        ? this.context.cropPageOffset
        : { x: 0, y: 0 };
    this.context.camera.fitToRect(
      { ...rect, x: rect.x + offset.x, y: rect.y + offset.y },
      padding,
      animate,
    );
  }

  screenToWorld(pt: { x: number; y: number }): { x: number; y: number } {
    return this.context.camera.screenToWorld(pt);
  }

  worldToScreen(pt: { x: number; y: number }): { x: number; y: number } {
    return this.context.camera.worldToScreen(pt);
  }

  showCropOverlay(
    blockId: number,
    imageRect: CropRect,
    initialCrop?: CropRect,
    transform?: {
      rotation: number;
      flipH: boolean;
      flipV: boolean;
      sourceWidth: number;
      sourceHeight: number;
    },
  ): void {
    const context = this.context;
    this.blocks.hideTransformer();
    context.sourceImageCropPreview?.destroy();
    context.sourceImageCropPreview = undefined;
    const node = context.nodeMap.get(blockId);
    if (node instanceof Konva.Image) {
      const crop = initialCrop ?? imageRect;
      const preview = showSourceCropPreview(node, context.contentLayer, imageRect, crop, transform);
      if (!preview) {
        context.cropOverlay.hide();
        return;
      }
      context.sourceImageCropPreview = preview;
      context.cropOverlay.applyViewportScale(context.camera.getZoom());
      context.cropOverlay.show(preview.toOverlay(imageRect), preview.toOverlay(crop), preview.pose);
      context.contentLayer.batchDraw();
      return;
    }
    const offset = this.blocks.pageView.getBlockOffset(blockId);
    context.cropPageOffset = offset;
    const layoutImageRect = {
      ...imageRect,
      x: imageRect.x + offset.x,
      y: imageRect.y + offset.y,
    };
    const layoutCrop = initialCrop
      ? { ...initialCrop, x: initialCrop.x + offset.x, y: initialCrop.y + offset.y }
      : undefined;
    expandPageNodeForCrop(context.nodeMap, blockId, imageRect, transform);
    // Crop mode renders the full original image (imageRect), not the committed
    // crop. Point the camera's pan-clamp bounds at that expanded canvas so the
    // fitToRect(crop) that follows can center the crop instead of being clamped
    // back to the (smaller) committed page size.
    if (!this.blocks.pageView.isContinuous()) {
      context.camera.setPageSize(imageRect.width, imageRect.height);
    }
    context.cropOverlay.applyViewportScale(context.camera.getZoom());
    context.cropOverlay.show(layoutImageRect, layoutCrop);
    context.contentLayer.batchDraw();
  }

  hideCropOverlay(): void {
    const context = this.context;
    context.cropOverlay.hide();
    const hadSourcePreview = Boolean(context.sourceImageCropPreview);
    context.sourceImageCropPreview?.destroy();
    context.sourceImageCropPreview = undefined;
    clearCropOverlayFlags(context.nodeMap);
    // Restore pan-clamp bounds to the committed page size now that the full
    // image is no longer shown.
    if (!hadSourcePreview && context.lastPageSize && !this.blocks.pageView.isContinuous()) {
      context.camera.setPageSize(context.lastPageSize.width, context.lastPageSize.height);
    }
    context.cropPageOffset = { x: 0, y: 0 };
  }

  offsetCropChildNodes(childIds: number[], dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    const context = this.context;
    for (const childId of childIds) {
      const node = context.nodeMap.get(childId);
      if (node) {
        node.x(node.x() + dx);
        node.y(node.y() + dy);
      }
    }
    context.contentLayer.batchDraw();
  }

  setCropRect(rect: CropRect): void {
    const preview = this.context.sourceImageCropPreview;
    if (preview) {
      this.context.cropOverlay.setCropRect(preview.toOverlay(rect));
      return;
    }
    const { x, y } = this.context.cropPageOffset;
    this.context.cropOverlay.setCropRect({ ...rect, x: rect.x + x, y: rect.y + y });
  }

  setCropRatio(ratio: number | null): void {
    const preview = this.context.sourceImageCropPreview;
    this.context.cropOverlay.setRatio(
      preview && ratio !== null ? preview.scaleRatio(ratio) : ratio,
    );
  }

  getCropRect(): CropRect | null {
    const overlay = this.context.cropOverlay;
    if (!overlay.isVisible()) return null;
    const rect = overlay.getCropRect();
    const preview = this.context.sourceImageCropPreview;
    if (preview) return preview.toSource(rect);
    const { x, y } = this.context.cropPageOffset;
    return { ...rect, x: rect.x - x, y: rect.y - y };
  }

  getCropImageRect(): CropRect | null {
    const overlay = this.context.cropOverlay;
    if (!overlay.isVisible()) return null;
    const rect = overlay.getImageRect();
    const preview = this.context.sourceImageCropPreview;
    if (preview) return preview.toSource(rect);
    const { x, y } = this.context.cropPageOffset;
    return { ...rect, x: rect.x - x, y: rect.y - y };
  }

  showImageFillCropPreview(blockId: number, crop: ImageFillCrop): ImageFillCrop | null {
    const context = this.context;
    this.blocks.hideTransformer();
    context.hoverOutline.hide();
    context.selectionRect.visible(false);
    const shown = context.imageFillCrop.show(blockId, crop);
    context.uiLayer.batchDraw();
    return shown;
  }

  setImageFillCropPreview(crop: ImageFillCrop, ratio?: number | null): ImageFillCrop | null {
    return this.context.imageFillCrop.set(crop, ratio);
  }

  hideImageFillCropPreview(): void {
    this.context.imageFillCrop.hide();
    this.context.uiLayer.batchDraw();
  }
}
