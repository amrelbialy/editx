import type { BlockData } from "./block/block.types";
import { BlockSnapshot } from "./block/block-snapshot";
import {
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  FILL_IMAGE_SRC,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
  IMAGE_SRC,
} from "./block/property-keys";
import type { ImageAssetLease, ImageAssetReference } from "./image-asset";
import { renderingImageReferences } from "./image-asset-dependencies";
import { imageAssetKey } from "./image-asset-key";

export interface RasterExportSnapshot {
  readonly rootIds: readonly number[];
  readonly blocks: ReadonlyMap<number, BlockData>;
}

export function captureRasterExport(
  rootIds: readonly number[],
  resolveBlock: (id: number) => BlockData | undefined,
  contextIds: readonly number[] = [],
): RasterExportSnapshot {
  const source = new Map<number, BlockData>();
  const active = new Set<number>();
  const visit = (id: number): void => {
    if (active.has(id)) throw new Error(`Cyclic raster export graph at block ${id}`);
    if (source.has(id)) return;
    const block = resolveBlock(id);
    if (!block) throw new Error(`Raster export block ${id} not found`);
    active.add(id);
    source.set(id, block);
    for (const dependencyId of [
      block.shapeId,
      block.fillId,
      ...block.effectIds,
      ...block.children,
    ]) {
      if (dependencyId !== null) visit(dependencyId);
    }
    active.delete(id);
  };
  for (const rootId of rootIds) visit(rootId);
  for (const contextId of contextIds) {
    const block = resolveBlock(contextId);
    if (!block) throw new Error(`Raster export context block ${contextId} not found`);
    source.set(contextId, block);
  }
  const snapshotter = new BlockSnapshot(source);
  return Object.freeze({
    rootIds: Object.freeze([...rootIds]),
    blocks: new Map([...source.keys()].map((id) => [id, snapshotter.snapshot(id)!])),
  });
}

export async function pinRasterAssets(
  snapshot: RasterExportSnapshot,
  acquire: (reference: ImageAssetReference) => Promise<ImageAssetLease>,
): Promise<{ readonly snapshot: RasterExportSnapshot; release(): void }> {
  const leases: ImageAssetLease[] = [];
  try {
    const urls = new Map<string, string>();
    const references = renderingImageReferences(snapshot.blocks, snapshot.rootIds);
    const settled = await Promise.allSettled(references.map((reference) => acquire(reference)));
    for (let index = 0; index < settled.length; index++) {
      const result = settled[index];
      if (result.status === "fulfilled") {
        leases.push(result.value);
        urls.set(imageAssetKey(references[index]), result.value.url);
      }
    }
    const failed = settled.find(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    if (failed) throw failed.reason;
    const blocks = new Map<number, BlockData>();
    for (const [id, block] of snapshot.blocks) {
      const properties = { ...block.properties };
      inject(properties, false, urls);
      inject(properties, true, urls);
      blocks.set(id, Object.freeze({ ...block, properties: Object.freeze(properties) }));
    }
    return Object.freeze({
      snapshot: Object.freeze({ rootIds: snapshot.rootIds, blocks }),
      release: () => {
        while (leases.length) leases.pop()!.release();
      },
    });
  } catch (error) {
    while (leases.length) leases.pop()!.release();
    throw error;
  }
}

export function hasStableRasterAssets(snapshot: RasterExportSnapshot): boolean {
  return renderingImageReferences(snapshot.blocks, snapshot.rootIds).length > 0;
}

function inject(
  properties: Record<string, unknown>,
  fill: boolean,
  urls: ReadonlyMap<string, string>,
): void {
  const sourceKey = fill ? FILL_IMAGE_SOURCE_ID : IMAGE_SOURCE_ID;
  const assetKey = fill ? FILL_IMAGE_ASSET_ID : IMAGE_ASSET_ID;
  const urlKey = fill ? FILL_IMAGE_SRC : IMAGE_SRC;
  const sourceId = properties[sourceKey];
  const assetId = properties[assetKey];
  if (typeof sourceId !== "string" || typeof assetId !== "string") return;
  const url = urls.get(imageAssetKey({ sourceId, assetId }));
  if (url) properties[urlKey] = url;
}
