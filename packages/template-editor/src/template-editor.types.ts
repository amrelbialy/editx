import type {
  EditorPlugin,
  EditxEngine,
  ImageAssetItem,
  ImageAssetSource,
  TypefaceDefinition,
  TypefaceResolver,
} from "@editx/engine";
import type { ThemeOptions } from "@editx/ui";
import type { CSSProperties } from "react";
import type { TemplateFileFormats } from "./file-formats.types";

export interface TemplateEditorHandle {
  readonly engine: EditxEngine;
}

export type TemplateEditorInitialDocument =
  | { readonly type: "json"; readonly json: string }
  | { readonly type: "archive"; readonly bytes: Uint8Array };

export type MaybePromise<T> = T | Promise<T>;

export interface TemplateCatalogCategory {
  readonly id: string;
  readonly label: string;
}

export interface TemplateCatalogThumbnail {
  readonly url: string;
  readonly alt?: string;
  readonly width?: number;
  readonly height?: number;
}

export interface TemplateCatalogItem {
  readonly id: string;
  readonly label: string;
  readonly thumbnail: TemplateCatalogThumbnail;
}

export interface TemplateCatalogProvider {
  listCategories(request: {
    readonly signal: AbortSignal;
  }): MaybePromise<{ readonly items: readonly TemplateCatalogCategory[] }>;
  listTemplates(request: {
    readonly query?: string;
    readonly categoryId?: string;
    readonly cursor?: string;
    readonly limit?: number;
    readonly signal: AbortSignal;
  }): MaybePromise<{
    readonly items: readonly TemplateCatalogItem[];
    readonly nextCursor?: string;
  }>;
  getDocument(request: {
    readonly templateId: string;
    readonly signal: AbortSignal;
  }): MaybePromise<TemplateEditorInitialDocument>;
}

export type ConfirmDocumentReplacementRequest =
  | { readonly reason: "template"; readonly template: TemplateCatalogItem }
  | { readonly reason: "import"; readonly fileName: string };

export type ConfirmDocumentReplacement = (
  request: ConfirmDocumentReplacementRequest,
) => MaybePromise<boolean>;

export interface TemplateEditorSavePayload {
  readonly kind: "editx-document-json";
  readonly documentId: string;
  readonly json: string;
}

export type TemplateEditorSaveCallback = (
  payload: TemplateEditorSavePayload,
) => void | Promise<void>;

export type TemplateEditorMode = "creator" | "personalization" | "preview";

export interface TemplateEditorLifecycleOptions {
  onReady?: (handle: TemplateEditorHandle) => void;
  onError?: (error: Error) => void;
}

export interface SourceListRequest {
  readonly query?: string;
  readonly cursor?: string;
  readonly signal: AbortSignal;
}

export interface SourceListResult<T> {
  readonly items: readonly T[];
  readonly nextCursor?: string;
}

export type AssetSourceItem = ImageAssetItem;

/** Host-provided image source, registered on `engine.asset` as an `"image"` source at mount. */
export type AssetSource = Omit<ImageAssetSource, "kind">;

export interface TypefaceSource {
  readonly id: string;
  readonly label: string;
  list(
    request: SourceListRequest,
  ): SourceListResult<TypefaceDefinition> | Promise<SourceListResult<TypefaceDefinition>>;
  readonly resolve: TypefaceResolver;
}

/** `bundled` keeps the built-in offline presets; `remote` loads a version-pinned hosted manifest. */
export type PresetCatalogSource =
  | { readonly type: "bundled" }
  | { readonly type: "remote"; readonly version: string; readonly manifestUrl: string };

export interface PresetCatalogOptions {
  /** Defaults to the Editx-hosted catalog shared with the image editor. */
  readonly source?: PresetCatalogSource;
}

export interface TemplateEditorProps extends TemplateEditorLifecycleOptions {
  assetSources?: readonly AssetSource[];
  className?: string;
  confirmDocumentReplacement?: ConfirmDocumentReplacement;
  /** Enables editable PPTX and SVG conversion in the file menu. */
  fileFormats?: TemplateFileFormats;
  initialDocument?: TemplateEditorInitialDocument;
  mode?: TemplateEditorMode;
  onModeChange?: (mode: TemplateEditorMode) => void;
  onSave?: TemplateEditorSaveCallback;
  /** Installed once on `engine.asset`, after host sources and before the initial document loads. */
  plugins?: readonly EditorPlugin[];
  /** Text/Shapes preset catalog; falls back to built-in presets while loading or on failure. */
  presetCatalog?: PresetCatalogOptions;
  style?: CSSProperties;
  templateCatalog?: TemplateCatalogProvider;
  theme?: ThemeOptions;
  typefaceSources?: readonly TypefaceSource[];
}
