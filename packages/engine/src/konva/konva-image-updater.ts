import type Konva from "konva";
import type { BlockData } from "../block/block.types";
import {
  CROP_ENABLED,
  CROP_FLIP_HORIZONTAL,
  CROP_FLIP_VERTICAL,
  CROP_HEIGHT,
  CROP_WIDTH,
  CROP_X,
  CROP_Y,
  IMAGE_ORIGINAL_HEIGHT,
  IMAGE_ORIGINAL_WIDTH,
  IMAGE_SRC,
} from "../block/property-keys";
import type { CropRect } from "../utils/crop-math";
import { loadAuthoredNodeImage, type RuntimeImageAssetResolver } from "./konva-image-source";
import { applyFilters } from "./konva-node-filters";
import type { WebGLFilterRenderer } from "./webgl-filter-renderer";

interface AuthoredCrop extends CropRect {
  sourceWidth: number;
  sourceHeight: number;
}

function applySourceCrop(node: Konva.Image, image?: HTMLImageElement): void {
  const crop: AuthoredCrop = node.getAttr("_authoredSourceCrop");
  // Asset variants may decode at a different resolution than the authored source.
  const scaleX = image && crop.sourceWidth > 0 ? image.naturalWidth / crop.sourceWidth : 1;
  const scaleY = image && crop.sourceHeight > 0 ? image.naturalHeight / crop.sourceHeight : 1;
  node.crop({
    x: crop.x * scaleX,
    y: crop.y * scaleY,
    width: crop.width * scaleX,
    height: crop.height * scaleY,
  });
}

export function updateImageNode(
  imgNode: Konva.Image,
  props: Record<string, unknown>,
  width: number,
  height: number,
  stage: Konva.Stage | null,
  webgl: WebGLFilterRenderer | null,
  block?: BlockData,
  resolveBlock?: (id: number) => BlockData | undefined,
  resolveAsset?: RuntimeImageAssetResolver,
): void {
  const cropEnabled = (props[CROP_ENABLED] as boolean) ?? false;
  const cropX = (props[CROP_X] as number) ?? 0;
  const cropY = (props[CROP_Y] as number) ?? 0;
  const cropW = (props[CROP_WIDTH] as number) ?? 0;
  const cropH = (props[CROP_HEIGHT] as number) ?? 0;

  imgNode.width(width);
  imgNode.height(height);
  const crop: AuthoredCrop = {
    ...(cropEnabled && cropW > 0 && cropH > 0
      ? { x: cropX, y: cropY, width: cropW, height: cropH }
      : { x: 0, y: 0, width: 0, height: 0 }),
    sourceWidth: (props[IMAGE_ORIGINAL_WIDTH] as number) ?? 0,
    sourceHeight: (props[IMAGE_ORIGINAL_HEIGHT] as number) ?? 0,
  };
  imgNode.setAttr("_authoredSourceCrop", crop);
  applySourceCrop(imgNode, imgNode.getAttr("_sourceImage"));

  const flipH = (props[CROP_FLIP_HORIZONTAL] as boolean) ?? false;
  const flipV = (props[CROP_FLIP_VERTICAL] as boolean) ?? false;
  imgNode.scaleX(flipH ? -1 : 1);
  imgNode.scaleY(flipV ? -1 : 1);
  if (flipH) imgNode.offsetX(width);
  else imgNode.offsetX(0);
  if (flipV) imgNode.offsetY(height);
  else imgNode.offsetY(0);

  const src = (props[IMAGE_SRC] as string) ?? "";
  const sourceId = (props["image/sourceId"] as string) ?? "";
  const assetId = (props["image/assetId"] as string) ?? "";
  const identity = sourceId && assetId ? `asset:${sourceId}\0${assetId}` : `url:${src}`;
  const hasSource = src !== "" || (sourceId !== "" && assetId !== "");
  if (!hasSource) {
    loadAuthoredNodeImage(imgNode, props, false, resolveAsset, () => {});
    return;
  }
  const srcChanged = src
    ? imgNode.getAttr("loadedSrc") !== src
    : imgNode.getAttr("__authoredImageIdentity") !== identity ||
      imgNode.getAttr("__imageLoadError") !== undefined;
  if (srcChanged) {
    loadAuthoredNodeImage(imgNode, props, false, resolveAsset, (image) => {
      applySourceCrop(imgNode, image);
      if (block) applyFilters(imgNode, block, stage, webgl, resolveBlock);
      else if (imgNode.filters()?.length) imgNode.cache();
      stage?.batchDraw();
    });
  }

  // Only filter synchronously when the source is already loaded. When the src
  // changed, filtering happens inside the load callback above (once the source
  // image actually exists), so WebGL/CPU filtering isn't silently skipped.
  if (block && !srcChanged) {
    applyFilters(imgNode, block, stage, webgl, resolveBlock);
  }
}
