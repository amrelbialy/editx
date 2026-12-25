import type { ImageAssetReference } from "./image-asset";

export type StableAssetExportScope = "scene" | "page" | "block" | "preview" | "thumbnail";

export class StableAssetExportError extends Error {
  readonly code = "STABLE_ASSET_EXPORT_UNSUPPORTED" as const;

  constructor(
    readonly scope: StableAssetExportScope,
    readonly rootId: number,
    readonly reference?: ImageAssetReference,
  ) {
    const identity = reference ? ` ${reference.sourceId}/${reference.assetId}` : "";
    super(
      `Cannot export ${scope} ${rootId}: renderer does not support stable image asset${identity}`,
    );
    this.name = "StableAssetExportError";
  }
}
