import type { ImageSource } from "./block.types";
import type { BlockStore } from "./block-store";
import {
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  FILL_IMAGE_SRC,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
  IMAGE_SRC,
} from "./property-keys";

export interface ImageSourceKeys {
  url: string;
  sourceId: string;
  assetId: string;
}

export function imageSourceKeys(fill: boolean): ImageSourceKeys {
  return fill
    ? { url: FILL_IMAGE_SRC, sourceId: FILL_IMAGE_SOURCE_ID, assetId: FILL_IMAGE_ASSET_ID }
    : { url: IMAGE_SRC, sourceId: IMAGE_SOURCE_ID, assetId: IMAGE_ASSET_ID };
}

export function normalizeImageSource(source: ImageSource): ImageSource {
  if (source.type === "url") {
    if (!source.url) return { type: "none" };
    return { type: "url", url: source.url };
  }
  if (source.type === "asset") {
    if (!source.sourceId || !source.assetId) {
      throw new TypeError("Stable image sourceId and assetId must be non-empty");
    }
    return { type: "asset", sourceId: source.sourceId, assetId: source.assetId };
  }
  return { type: "none" };
}

export function readImageSource(store: BlockStore, blockId: number, fill = false): ImageSource {
  const keys = imageSourceKeys(fill);
  const sourceId = store.getString(blockId, keys.sourceId);
  const assetId = store.getString(blockId, keys.assetId);
  if (sourceId && assetId) return { type: "asset", sourceId, assetId };
  const url = store.getString(blockId, keys.url);
  return url ? { type: "url", url } : { type: "none" };
}

export function imageSourceValues(
  source: ImageSource,
  fill = false,
): ReadonlyArray<readonly [string, string]> {
  const normalized = normalizeImageSource(source);
  const keys = imageSourceKeys(fill);
  return [
    [keys.url, normalized.type === "url" ? normalized.url : ""],
    [keys.sourceId, normalized.type === "asset" ? normalized.sourceId : ""],
    [keys.assetId, normalized.type === "asset" ? normalized.assetId : ""],
  ];
}
