import type Konva from "konva";
import {
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  FILL_IMAGE_SRC,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
  IMAGE_SRC,
} from "../block/property-keys";
import type { ImageAssetReference } from "../image-asset";
import { loadNodeImage } from "./konva-image-load";

export type RuntimeImageAssetResolver = (reference: ImageAssetReference) => Promise<string>;

export function loadAuthoredNodeImage(
  node: Konva.Image,
  properties: Record<string, unknown>,
  fill: boolean,
  resolveAsset: RuntimeImageAssetResolver | undefined,
  onLoaded: (image: HTMLImageElement) => void,
): void {
  const urlKey = fill ? FILL_IMAGE_SRC : IMAGE_SRC;
  const sourceKey = fill ? FILL_IMAGE_SOURCE_ID : IMAGE_SOURCE_ID;
  const assetKey = fill ? FILL_IMAGE_ASSET_ID : IMAGE_ASSET_ID;
  const url = (properties[urlKey] as string) ?? "";
  const sourceId = (properties[sourceKey] as string) ?? "";
  const assetId = (properties[assetKey] as string) ?? "";
  const identity = sourceId && assetId ? `asset:${sourceId}\0${assetId}` : `url:${url}`;

  const request = {};
  node.setAttr("__authoredImageIdentity", identity);
  node.setAttr("__imageSourceRequest", request);
  node.setAttr("__imageLoadError", undefined);
  if (node.image()) node.image(null as unknown as CanvasImageSource);
  node.setAttr("_sourceImage", undefined);
  if (!url && (!sourceId || !assetId)) {
    node.setAttr("loadedSrc", undefined);
    node.setAttr("__pendingSrc", undefined);
    node.setAttr("__imageReady", Promise.resolve());
    return;
  }

  if (url) {
    loadNodeImage(
      node,
      url,
      (image) => {
        if (node.getAttr("__imageSourceRequest") === request) onLoaded(image);
      },
      undefined,
      () => node.getAttr("__imageSourceRequest") === request,
    );
    return;
  }

  const resolved = resolveAsset
    ? resolveAsset({ sourceId, assetId })
    : Promise.reject(new Error("No image asset resolver configured"));
  const ready = resolved
    .then((src) => {
      if (node.getAttr("__imageSourceRequest") !== request) return;
      loadNodeImage(
        node,
        src,
        (image) => {
          if (node.getAttr("__imageSourceRequest") === request) onLoaded(image);
        },
        undefined,
        () => node.getAttr("__imageSourceRequest") === request,
      );
      return node.getAttr("__imageReady") as Promise<void>;
    })
    .catch((error: unknown) => {
      if (node.getAttr("__imageSourceRequest") === request) {
        if (node.image()) node.image(null as unknown as CanvasImageSource);
        node.setAttr("_sourceImage", undefined);
        node.setAttr("__imageLoadError", error);
        node.setAttr("__authoredImageIdentity", undefined);
      }
    });
  node.setAttr("__imageReady", ready);
}
