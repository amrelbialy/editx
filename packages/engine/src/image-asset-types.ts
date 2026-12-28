export interface ImageAssetReference {
  readonly sourceId: string;
  readonly assetId: string;
}

export type ResolvedImageAsset =
  | { readonly url: string }
  | {
      readonly bytes: Blob | ArrayBuffer | Uint8Array;
      readonly mimeType?: string;
    };

export type ImageAssetResolver = (
  reference: ImageAssetReference,
  signal: AbortSignal,
  context: { readonly purpose: "render" | "archive" },
) => ResolvedImageAsset | Promise<ResolvedImageAsset>;

export type ImageAssetErrorCode =
  | "NO_RESOLVER"
  | "RESOLUTION_FAILED"
  | "INVALID_RESULT"
  | "DISPOSED";

export class ImageAssetError extends Error {
  constructor(
    readonly code: ImageAssetErrorCode,
    readonly reference: ImageAssetReference,
    message: string,
    readonly cause?: unknown,
  ) {
    super(`Cannot resolve image asset ${reference.sourceId}/${reference.assetId}: ${message}`);
    this.name = "ImageAssetError";
  }
}

export type ImageAssetState =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly url: string }
  | { readonly status: "error"; readonly error: ImageAssetError };

export interface ImageAssetLease {
  readonly url: string;
  /** Trustworthy resolver/archive MIME metadata, when supplied with bytes. */
  readonly mimeType?: string;
  release(): void;
}
