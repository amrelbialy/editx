import Konva from "konva";
import type { CropRect } from "../utils/crop-math";
import { type CropImageTransform, createSourceImageCropPreview } from "./konva-crop-helpers";

export interface SourceCropPreview {
  pose: { x: number; y: number; rotation: number };
  toOverlay(rect: CropRect): CropRect;
  toSource(rect: CropRect): CropRect;
  scaleRatio(ratio: number): number;
  destroy(): void;
}

export function showSourceCropPreview(
  node: Konva.Image,
  contentLayer: Konva.Layer,
  sourceBounds: CropRect,
  crop: CropRect,
  transform?: CropImageTransform,
): SourceCropPreview | null {
  const parent = node.getParent();
  if (!parent || node.width() <= 0 || node.height() <= 0) return null;

  const inParent = node.getTransform();
  const left = node.scaleX() < 0 ? node.width() : 0;
  const top = node.scaleY() < 0 ? node.height() : 0;
  const localOrigin = inParent.point({ x: left, y: top });
  const width = node.width() * Math.abs(node.scaleX());
  const height = node.height() * Math.abs(node.scaleY());
  const localScaleX = width / crop.width;
  const localScaleY = height / crop.height;

  const preview = createSourceImageCropPreview(node, sourceBounds, transform);
  if (!preview) return null;
  preview.opacity(node.opacity());
  // Anchor the committed crop to the layer frame; the rest of the source extends around it.
  const group = new Konva.Group({
    ...localOrigin,
    rotation: node.rotation(),
    offsetX: crop.x,
    offsetY: crop.y,
    scaleX: localScaleX,
    scaleY: localScaleY,
    listening: false,
  });
  group.add(preview);
  parent.add(group);
  group.zIndex(node.zIndex());
  const wasVisible = node.visible();
  node.hide();

  const inWorld = group.getAbsoluteTransform(contentLayer);
  const origin = inWorld.point({ x: crop.x, y: crop.y });
  const xAxis = inWorld.point({ x: crop.x + 1, y: crop.y });
  const yAxis = inWorld.point({ x: crop.x, y: crop.y + 1 });
  const dx = xAxis.x - origin.x;
  const dy = xAxis.y - origin.y;
  const sx = Math.hypot(dx, dy);
  const sy = Math.hypot(yAxis.x - origin.x, yAxis.y - origin.y);
  return {
    pose: { ...origin, rotation: (Math.atan2(dy, dx) * 180) / Math.PI },
    toOverlay: ({ x, y, width, height }) => ({
      x: (x - crop.x) * sx,
      y: (y - crop.y) * sy,
      width: width * sx,
      height: height * sy,
    }),
    toSource: ({ x, y, width, height }) => ({
      x: x / sx + crop.x,
      y: y / sy + crop.y,
      width: width / sx,
      height: height / sy,
    }),
    scaleRatio: (ratio) => (ratio * sx) / sy,
    destroy: () => {
      group.destroy();
      node.visible(wasVisible);
      contentLayer.batchDraw();
    },
  };
}
