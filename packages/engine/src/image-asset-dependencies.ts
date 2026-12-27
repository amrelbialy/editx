import type { BlockData, ReadonlyBlockData } from "./block/block.types";
import {
  FILL_ENABLED,
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  FILL_IMAGE_SRC,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
  IMAGE_SRC,
  OPACITY,
  VISIBLE,
} from "./block/property-keys";
import type { ImageAssetReference } from "./image-asset";
import { imageAssetKey, tupleKey } from "./image-asset-key";

export type ImageAssetDependencyScope =
  | { readonly type: "document" }
  | { readonly type: "pages"; readonly pageIds: readonly number[] }
  | { readonly type: "block"; readonly blockId: number };

export type ImageAssetDependencyUsage =
  | {
      readonly blockId: number;
      readonly property: typeof IMAGE_SRC | typeof FILL_IMAGE_SRC;
    }
  | {
      readonly property: "metadata/preview";
    }
  | {
      readonly property: `variables/${number}/defaultValue` | `variables/${number}/currentValue`;
    };

export type ImageAssetDependency =
  | {
      readonly type: "asset";
      readonly reference: ImageAssetReference;
      readonly usages: readonly ImageAssetDependencyUsage[];
    }
  | {
      readonly type: "url";
      readonly url: string;
      readonly usages: readonly ImageAssetDependencyUsage[];
    };

export interface ImageAssetDependencyReport {
  readonly dependencies: readonly ImageAssetDependency[];
  readonly results: readonly ImageAssetDependencyResult[];
  readonly used: readonly ImageAssetDependency[];
  readonly missing: readonly ImageAssetMissingDependency[];
}

export type ImageAssetDependencyErrorCode = "RESOLUTION_FAILED" | "DECODE_FAILED";

export class ImageAssetDependencyError extends Error {
  constructor(
    readonly code: ImageAssetDependencyErrorCode,
    readonly dependency: ImageAssetDependency,
    message: string,
    readonly cause?: unknown,
  ) {
    super(`Image dependency is missing: ${message}`);
    this.name = "ImageAssetDependencyError";
  }
}

export type ImageAssetDependencyResult =
  | { readonly status: "used"; readonly dependency: ImageAssetDependency }
  | ImageAssetMissingDependency;

export interface ImageAssetMissingDependency {
  readonly status: "missing";
  readonly dependency: ImageAssetDependency;
  readonly error: ImageAssetDependencyError;
}

export function collectImageDependencies(
  blocks: Iterable<ReadonlyBlockData>,
): ImageAssetDependency[] {
  const grouped = new Map<string, ImageAssetDependency>();
  for (const block of blocks) {
    if (block.type === "image" || block.type === "page") {
      addDependency(grouped, block, false);
    }
    if (block.type === "fill" && block.kind === "image") addDependency(grouped, block, true);
  }
  return [...grouped.values()].map((dependency) =>
    Object.freeze({
      ...dependency,
      usages: Object.freeze([...dependency.usages]),
    }),
  );
}

export function renderingImageReferences(
  blocks: ReadonlyMap<number, BlockData>,
  rootIds: readonly number[],
): ImageAssetReference[] {
  const references = new Map<string, ImageAssetReference>();
  const visit = (block: BlockData): void => {
    if (block.properties[VISIBLE] === false || block.properties[OPACITY] === 0) return;
    addReference(references, block, false);
    if (
      block.type === "graphic" &&
      block.properties[FILL_ENABLED] !== false &&
      block.fillId !== null
    ) {
      const fill = blocks.get(block.fillId);
      if (fill?.kind === "image") addReference(references, fill, true);
    }
    for (const childId of block.children) {
      const child = blocks.get(childId);
      if (child) visit(child);
    }
  };
  for (const rootId of rootIds) {
    const root = blocks.get(rootId);
    if (root) visit(root);
  }
  return [...references.values()];
}

function addDependency(
  grouped: Map<string, ImageAssetDependency>,
  block: ReadonlyBlockData,
  fill: boolean,
): void {
  const properties = block.properties;
  const sourceId = properties[fill ? FILL_IMAGE_SOURCE_ID : IMAGE_SOURCE_ID];
  const assetId = properties[fill ? FILL_IMAGE_ASSET_ID : IMAGE_ASSET_ID];
  const property = fill ? FILL_IMAGE_SRC : IMAGE_SRC;
  const url = properties[property];
  let key: string;
  let dependency: ImageAssetDependency;
  if (typeof sourceId === "string" && sourceId && typeof assetId === "string" && assetId) {
    key = tupleKey("asset", sourceId, assetId);
    dependency = {
      type: "asset",
      reference: Object.freeze({ sourceId, assetId }),
      usages: [],
    };
  } else if (typeof url === "string" && url) {
    key = tupleKey("url", url);
    dependency = { type: "url", url, usages: [] };
  } else return;
  const current = grouped.get(key) ?? dependency;
  (current.usages as ImageAssetDependencyUsage[]).push(
    Object.freeze({ blockId: block.id, property }),
  );
  grouped.set(key, current);
}

function addReference(
  grouped: Map<string, ImageAssetReference>,
  block: BlockData,
  fill: boolean,
): void {
  const sourceId = block.properties[fill ? FILL_IMAGE_SOURCE_ID : IMAGE_SOURCE_ID];
  const assetId = block.properties[fill ? FILL_IMAGE_ASSET_ID : IMAGE_ASSET_ID];
  if (typeof sourceId !== "string" || !sourceId || typeof assetId !== "string" || !assetId) return;
  grouped.set(imageAssetKey({ sourceId, assetId }), { sourceId, assetId });
}
