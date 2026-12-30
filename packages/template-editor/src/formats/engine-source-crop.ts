import {
  CROP_ENABLED,
  CROP_HEIGHT,
  CROP_WIDTH,
  CROP_X,
  CROP_Y,
  type EditxEngine,
  IMAGE_ORIGINAL_HEIGHT,
  IMAGE_ORIGINAL_WIDTH,
} from "@editx/engine";
import { type Frame, hasVisiblePictureCrop, type PictureInsets } from "./format-model";

type Block = EditxEngine["block"];

export function sourceImageFrame(width: number, height: number, crop: PictureInsets): Frame {
  const w = width / (1 - crop.left - crop.right);
  const h = height / (1 - crop.top - crop.bottom);
  return { x: -crop.left * w, y: -crop.top * h, width: w, height: h };
}

export function setSourceCrop(
  block: Block,
  id: number,
  { left, top, right, bottom }: PictureInsets,
  width: number,
  height: number,
): void {
  block.setFloat(id, CROP_X, left * width);
  block.setFloat(id, CROP_Y, top * height);
  block.setFloat(id, CROP_WIDTH, (1 - left - right) * width);
  block.setFloat(id, CROP_HEIGHT, (1 - top - bottom) * height);
  block.setBool(id, CROP_ENABLED, true);
}

export function collectSourceCrop(block: Block, id: number): PictureInsets | undefined {
  const width = block.getFloat(id, IMAGE_ORIGINAL_WIDTH);
  const height = block.getFloat(id, IMAGE_ORIGINAL_HEIGHT);
  const x = block.getFloat(id, CROP_X);
  const y = block.getFloat(id, CROP_Y);
  const w = block.getFloat(id, CROP_WIDTH);
  const h = block.getFloat(id, CROP_HEIGHT);
  if (
    ![x, y, w, h, width, height].every(Number.isFinite) ||
    !(w > 0 && h > 0 && width > 0 && height > 0)
  )
    return;
  const insets = [x / width, y / height, (width - x - w) / width, (height - y - h) / height];
  const [left, top, right, bottom] = insets;
  const [l, t, r, b] = insets.map((edge) => Math.round(edge * 100000));
  if (hasVisiblePictureCrop({ left: l, top: t, right: r, bottom: b }, 100000)) {
    return { left, top, right, bottom };
  }
}
