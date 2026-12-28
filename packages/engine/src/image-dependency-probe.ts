import { loadImage } from "./utils/image-loader";

export async function probeImageUrl(
  url: string,
): Promise<{ readonly width: number; readonly height: number }> {
  const image = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable");
  context.drawImage(image, 0, 0, 1, 1);
  context.getImageData(0, 0, 1, 1);
  return Object.freeze({
    width: image.naturalWidth || image.width,
    height: image.naturalHeight || image.height,
  });
}
