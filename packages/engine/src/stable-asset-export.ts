import type { BlockData } from "./block/block.types";
import type { BlockStore } from "./block/block-store";
import {
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
} from "./block/property-keys";

export type StableAssetExportScope = "scene" | "page" | "block" | "preview" | "thumbnail";

export class StableAssetExportError extends Error {
  readonly code = "STABLE_ASSET_EXPORT_UNSUPPORTED" as const;

  constructor(
    readonly scope: StableAssetExportScope,
    readonly rootId: number,
    readonly blockId: number,
  ) {
    super(
      `Cannot export ${scope} ${rootId}: block ${blockId} uses a stable image asset; asset exports require D5`,
    );
    this.name = "StableAssetExportError";
  }
}

export function assertNoStableAssets(
  store: BlockStore,
  rootId: number,
  scope: StableAssetExportScope,
): void {
  const seen = new Set<number>();
  const visit = (id: number): void => {
    if (seen.has(id)) return;
    seen.add(id);
    const block = store.get(id);
    if (!block) return;
    if (hasStableAsset(block)) throw new StableAssetExportError(scope, rootId, id);
    for (const child of [...block.children, ...block.effectIds, block.shapeId, block.fillId]) {
      if (child != null) visit(child);
    }
  };
  visit(rootId);
}

function hasStableAsset(block: BlockData): boolean {
  const props = block.properties;
  return Boolean(
    (props[IMAGE_SOURCE_ID] && props[IMAGE_ASSET_ID]) ||
      (props[FILL_IMAGE_SOURCE_ID] && props[FILL_IMAGE_ASSET_ID]),
  );
}
