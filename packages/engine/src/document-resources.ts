import type { EngineCore } from "./engine-core";
import type { FontFaceReference } from "./typeface";

export interface DocumentImageResource {
  readonly key: string;
  readonly bytes: Uint8Array;
  readonly mimeType: string;
}

export interface DocumentFontResource {
  readonly reference: FontFaceReference;
  readonly bytes: Uint8Array;
  readonly family: string;
  readonly weight: string;
  readonly style: string;
}

export interface DocumentResourceBundle {
  readonly images: readonly DocumentImageResource[];
  readonly fonts: readonly DocumentFontResource[];
}

export function replaceDocumentResources(
  engine: EngineCore,
  bundle?: DocumentResourceBundle,
): void {
  const fontsInvalidated = engine.typeface._setArchiveResources(bundle?.fonts ?? [], false);
  engine.imageAsset._setArchiveResources(
    new Map(
      (bundle?.images ?? []).map((resource) => [
        resource.key,
        { bytes: resource.bytes, mimeType: resource.mimeType },
      ]),
    ),
    fontsInvalidated,
  );
  engine.getRenderer()?.invalidateTypeface?.();
}
