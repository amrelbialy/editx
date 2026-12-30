import { loadImage } from "@editx/engine";
import type { Frame, MaskFill } from "./format-model";

export async function maskImageFrame(mask: MaskFill, src: string): Promise<Frame> {
  const { width, height, scale, offsetX, offsetY } = mask;
  const { naturalWidth, naturalHeight } = await loadImage(src);
  if (!(naturalWidth > 0 && naturalHeight > 0))
    throw new Error("Could not measure the mask image.");
  const factor = Math.max(width / naturalWidth, height / naturalHeight) * scale;
  return {
    x: width / 2 - (naturalWidth / 2 + offsetX) * factor,
    y: height / 2 - (naturalHeight / 2 + offsetY) * factor,
    width: naturalWidth * factor,
    height: naturalHeight * factor,
  };
}
