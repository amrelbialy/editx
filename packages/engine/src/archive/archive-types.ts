export const EDITX_ARCHIVE_KIND = "editx-archive" as const;
export const EDITX_ARCHIVE_SCHEMA_VERSION = 1 as const;
export const EDITX_PORTABLE_ARCHIVE_SCHEMA_VERSION = 2 as const;
export const EDITX_ARCHIVE_MEDIA_TYPE = "application/vnd.editx+zip" as const;

export const EDITX_ARCHIVE_PATHS = Object.freeze({
  manifest: "manifest.json",
  document: "document.json",
  assetsManifest: "assets/manifest.json",
  fontsManifest: "fonts/manifest.json",
  resourcesManifest: "resources/manifest.json",
  preview: "previews/preview.png",
} as const);

export interface EditxArchiveManifestV1 {
  readonly kind: typeof EDITX_ARCHIVE_KIND;
  readonly schemaVersion: typeof EDITX_ARCHIVE_SCHEMA_VERSION;
  readonly selfContained: false;
  readonly members: {
    readonly document: "document.json";
    readonly assetsManifest: "assets/manifest.json";
    readonly fontsManifest: "fonts/manifest.json";
    readonly preview?: "previews/preview.png";
  };
}

export type EditxArchiveAssetClassification =
  | "external-url"
  | "inline-data"
  | "blob-url"
  | "relative-or-opaque"
  | "stable-reference"
  | "unresolved";

export type EditxArchiveAssetLocationV1 =
  | {
      readonly blockId: number;
      readonly property: "image/src" | "fill/image/src";
    }
  | {
      readonly property: "metadata/preview";
    }
  | {
      readonly property: `variables/${number}/defaultValue` | `variables/${number}/currentValue`;
    }
  | {
      readonly property: `imageBindings/${number}/authoredSource`;
    };

interface EditxArchiveAssetBaseV1 {
  readonly id: string;
  readonly type: "image";
  readonly locations: readonly EditxArchiveAssetLocationV1[];
}

export type EditxArchiveAssetDependencyV1 =
  | (EditxArchiveAssetBaseV1 & {
      readonly classification: "stable-reference";
      readonly sourceId: string;
      readonly assetId: string;
      readonly source?: never;
    })
  | (EditxArchiveAssetBaseV1 & {
      readonly classification: "inline-data" | "unresolved";
      readonly source?: never;
    })
  | (EditxArchiveAssetBaseV1 & {
      readonly classification: "external-url" | "blob-url" | "relative-or-opaque";
      readonly source: string;
    });

export interface EditxArchiveAssetsManifestV1 {
  readonly kind: "editx-assets-manifest";
  readonly schemaVersion: 2;
  readonly dependencies: readonly EditxArchiveAssetDependencyV1[];
}

export type EditxArchiveFontLocationV1 =
  | {
      readonly blockId: number;
      readonly property: "text/fontFamily";
    }
  | {
      readonly blockId: number;
      readonly property: "text/runs.style.fontFamily";
      readonly runIndex: number | null;
    }
  | {
      readonly property:
        | `variables/${number}/defaultValue.style.fontFamily`
        | `variables/${number}/currentValue.style.fontFamily`
        | `bindings/${number}/stylePattern/${number}.style.fontFamily`
        | `inlineTextBindings/${number}/source/${number}.style.fontFamily`
        | `inlineTextBindings/${number}/source/${number}/stylePattern/${number}.style.fontFamily`;
      readonly runIndex: number;
    };

export interface EditxArchiveFontDependencyV1 {
  readonly family: string | null;
  readonly implicit: boolean;
  readonly resolution: "unresolved";
  readonly sourceId?: string;
  readonly typefaceId?: string;
  readonly faceId?: string;
  readonly locations: readonly EditxArchiveFontLocationV1[];
}

export interface EditxArchiveFontsManifestV1 {
  readonly kind: "editx-fonts-manifest";
  readonly schemaVersion: 1;
  readonly dependencies: readonly EditxArchiveFontDependencyV1[];
}

export interface CreateEditxArchiveInput {
  readonly documentJson: string;
  readonly preview?: Uint8Array;
}

export interface SaveEditxArchiveOptions {
  readonly preview?: Uint8Array;
}

export type PortableArchiveMode = "strict" | "allow-partial";

export interface SavePortableArchiveOptions {
  readonly mode?: PortableArchiveMode;
  readonly preview?: Uint8Array;
}

export interface PortableImageResource {
  readonly type: "image";
  readonly sourceId: string;
  readonly assetId: string;
}

export interface PortableFontResource {
  readonly type: "font";
  readonly sourceId: string;
  readonly typefaceId: string;
  readonly faceId: string;
}

export type PortableArchiveResource = PortableImageResource | PortableFontResource;
export type PortableArchiveMissingReason =
  | "unresolved"
  | "external-url"
  | "legacy-font"
  | "invalid-inline-data"
  | "resolver-returned-url"
  | "embedding-forbidden"
  | "embedding-permission-unknown";

export interface PortableArchiveMissingResource {
  readonly resource:
    | PortableArchiveResource
    | {
        readonly type: "image-url";
        readonly url: string;
      }
    | {
        readonly type: "legacy-font";
        readonly family: string;
      };
  readonly reason: PortableArchiveMissingReason;
  readonly message: string;
}

export interface EditxArchiveEmbeddedImageV2 extends PortableImageResource {
  readonly member: string;
  readonly digest: string;
  readonly byteLength: number;
  readonly mimeType: string;
}

export interface EditxArchiveEmbeddedFontV2 extends PortableFontResource {
  readonly member: string;
  readonly digest: string;
  readonly byteLength: number;
  readonly embeddingPermission: "allowed";
  readonly family: string;
  readonly weight: string;
  readonly style: string;
}

export interface EditxArchiveResourcesManifestV2 {
  readonly kind: "editx-resources-manifest";
  readonly schemaVersion: 1;
  readonly images: readonly EditxArchiveEmbeddedImageV2[];
  readonly fonts: readonly EditxArchiveEmbeddedFontV2[];
  readonly missing: readonly PortableArchiveMissingResource[];
}

export interface EditxArchiveManifestV2 {
  readonly kind: typeof EDITX_ARCHIVE_KIND;
  readonly schemaVersion: typeof EDITX_PORTABLE_ARCHIVE_SCHEMA_VERSION;
  readonly selfContained: boolean;
  readonly members: {
    readonly document: "document.json";
    readonly resourcesManifest: "resources/manifest.json";
    readonly preview?: "previews/preview.png";
  };
}

export interface PortableArchiveReport {
  readonly selfContained: boolean;
  readonly resources: EditxArchiveResourcesManifestV2;
}

export interface SavePortableArchiveResult {
  readonly bytes: Uint8Array;
  readonly report: PortableArchiveReport;
}

export interface EditxArchiveInfoV2 {
  readonly manifest: EditxArchiveManifestV2;
  readonly resources: EditxArchiveResourcesManifestV2;
}

export interface ReadEditxArchiveResultV2 extends EditxArchiveInfoV2 {
  readonly documentJson: string;
  readonly preview?: Uint8Array;
  /** Validated resource bytes used internally when installing an offline document. */
  readonly embedded: ReadonlyMap<string, Uint8Array>;
}

export type EditxArchiveInfo = EditxArchiveInfoV1 | EditxArchiveInfoV2;
export type ReadEditxArchiveResult = ReadEditxArchiveResultV1 | ReadEditxArchiveResultV2;

export interface EditxArchiveInfoV1 {
  readonly manifest: EditxArchiveManifestV1;
  readonly assets: EditxArchiveAssetsManifestV1;
  readonly fonts: EditxArchiveFontsManifestV1;
}

export interface ReadEditxArchiveResultV1 extends EditxArchiveInfoV1 {
  readonly documentJson: string;
  readonly preview?: Uint8Array;
}
