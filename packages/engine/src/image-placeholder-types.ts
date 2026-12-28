import type { ImageAssetReference } from "./image-asset";
import type { TemplateImageBindingProperty } from "./image-binding-types";

export interface ImagePlaceholderAcceptedMedia {
  readonly mimeTypes: readonly string[];
  readonly minPixelWidth?: number;
  readonly minPixelHeight?: number;
}

export interface ImagePlaceholderPermissions {
  readonly replace: boolean;
  readonly crop: boolean;
}

export interface ImagePlaceholderDefinition {
  readonly key: string;
  readonly blockId: number;
  readonly property: TemplateImageBindingProperty;
  readonly required: boolean;
  readonly acceptedMedia: ImagePlaceholderAcceptedMedia;
  readonly permissions: ImagePlaceholderPermissions;
}

export interface ImagePlaceholder extends ImagePlaceholderDefinition {
  readonly id: string;
}

export type ImagePlaceholderUpdate = Partial<
  Omit<ImagePlaceholderDefinition, "key" | "blockId" | "property">
>;

export type ImagePlaceholderErrorCode =
  | "PLACEHOLDER_NOT_FOUND"
  | "DUPLICATE_KEY"
  | "INVALID_PLACEHOLDER"
  | "REPLACEMENT_NOT_ALLOWED"
  | "CROP_NOT_ALLOWED"
  | "MEDIA_TYPE_NOT_ACCEPTED"
  | "MEDIA_TOO_SMALL"
  | "MEDIA_METADATA_UNAVAILABLE"
  | "STALE_STATE";

export class ImagePlaceholderError extends Error {
  constructor(
    readonly code: ImagePlaceholderErrorCode,
    message: string,
    readonly key?: string,
    readonly reference?: ImageAssetReference,
  ) {
    super(message);
    this.name = "ImagePlaceholderError";
  }
}
