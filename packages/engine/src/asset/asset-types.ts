import type { ImageAssetResolver } from "../image-asset-types";

export interface AssetListRequest {
  readonly query?: string;
  readonly cursor?: string;
  readonly limit?: number;
  readonly signal: AbortSignal;
}

export interface AssetListResult<TItem> {
  readonly items: readonly TItem[];
  readonly nextCursor?: string;
}

export interface AssetAttribution {
  readonly label: string;
  readonly url: string;
}

export interface ImageAssetItem {
  readonly id: string;
  readonly label: string;
  readonly thumbnailUrl?: string;
  readonly width?: number;
  readonly height?: number;
  readonly attribution?: AssetAttribution;
}

/**
 * A browsable image provider. Documents persist `{ sourceId, assetId }`, so the source `id`
 * must stay stable across releases.
 */
export interface ImageAssetSource {
  readonly kind: "image";
  readonly id: string;
  readonly label: string;
  list(
    request: AssetListRequest,
  ): AssetListResult<ImageAssetItem> | Promise<AssetListResult<ImageAssetItem>>;
  readonly resolve: ImageAssetResolver;
  /** Called when a user selects an asset, e.g. for provider usage tracking. */
  onUse?(asset: ImageAssetItem, signal: AbortSignal): void | Promise<void>;
  upload?(file: Blob, signal: AbortSignal): ImageAssetItem | Promise<ImageAssetItem>;
}

/** Every registrable source. New kinds (e.g. text or shape presets) extend this union. */
export type AssetSource = ImageAssetSource;
export type AssetSourceKind = AssetSource["kind"];
export type AssetSourceOfKind<K extends AssetSourceKind> = Extract<AssetSource, { kind: K }>;

export type AssetErrorCode = "INVALID_SOURCE" | "DUPLICATE_SOURCE" | "UNKNOWN_SOURCE" | "DISPOSED";

export class AssetError extends Error {
  constructor(
    readonly code: AssetErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AssetError";
  }
}
