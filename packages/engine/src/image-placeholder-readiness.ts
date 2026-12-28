import type { EngineCore } from "./engine-core";
import type { ImageAssetReference } from "./image-asset";
import { probeImageUrl } from "./image-dependency-probe";
import { type ImagePlaceholder, ImagePlaceholderError } from "./image-placeholder-types";

export interface ImageMediaMetadata {
  readonly mimeType?: string;
  readonly width: number;
  readonly height: number;
}

export async function inspectImageAsset(
  engine: EngineCore,
  reference: ImageAssetReference,
): Promise<ImageMediaMetadata> {
  const lease = await engine.imageAsset._acquire(reference);
  try {
    const dimensions = await probeImageUrl(lease.url);
    return Object.freeze({
      ...dimensions,
      ...(lease.mimeType ? { mimeType: lease.mimeType } : {}),
    });
  } finally {
    lease.release();
  }
}

export function assertImageAccepted(
  placeholder: ImagePlaceholder,
  metadata: ImageMediaMetadata,
  reference: ImageAssetReference,
): void {
  const accepted = placeholder.acceptedMedia.mimeTypes;
  const wildcard = accepted.includes("image/*");
  if (!wildcard) {
    if (!metadata.mimeType)
      throw new ImagePlaceholderError(
        "MEDIA_METADATA_UNAVAILABLE",
        `Placeholder ${placeholder.key} requires trustworthy MIME metadata`,
        placeholder.key,
        reference,
      );
    if (!accepted.includes(metadata.mimeType))
      throw new ImagePlaceholderError(
        "MEDIA_TYPE_NOT_ACCEPTED",
        `Placeholder ${placeholder.key} does not accept ${metadata.mimeType}`,
        placeholder.key,
        reference,
      );
  }
  if (
    (placeholder.acceptedMedia.minPixelWidth ?? 0) > metadata.width ||
    (placeholder.acceptedMedia.minPixelHeight ?? 0) > metadata.height
  )
    throw new ImagePlaceholderError(
      "MEDIA_TOO_SMALL",
      `Image dimensions do not satisfy placeholder ${placeholder.key}`,
      placeholder.key,
      reference,
    );
}
