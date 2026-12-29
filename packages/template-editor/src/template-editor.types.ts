import type {
  EditxEngine,
  ImageAssetResolver,
  TypefaceDefinition,
  TypefaceResolver,
} from "@editx/engine";
import type { ThemeOptions } from "@editx/ui";
import type { CSSProperties } from "react";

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

export interface AssetSourceItem {
  readonly id: string;
  readonly label: string;
  readonly thumbnailUrl?: string;
  readonly width?: number;
  readonly height?: number;
  readonly attribution?: { readonly label: string; readonly url: string };
}

export interface AssetSource {
  readonly id: string;
  readonly label: string;
  list(
    request: SourceListRequest,
  ): SourceListResult<AssetSourceItem> | Promise<SourceListResult<AssetSourceItem>>;
  readonly resolve: ImageAssetResolver;
  onUse?(asset: AssetSourceItem, signal: AbortSignal): void | Promise<void>;
  upload?(file: File, signal: AbortSignal): AssetSourceItem | Promise<AssetSourceItem>;
}

export interface TypefaceSource {
  readonly id: string;
  readonly label: string;
  list(
    request: SourceListRequest,
  ): SourceListResult<TypefaceDefinition> | Promise<SourceListResult<TypefaceDefinition>>;
  readonly resolve: TypefaceResolver;
}

export interface TemplateEditorProps extends TemplateEditorLifecycleOptions {
  assetSources?: readonly AssetSource[];
  className?: string;
  confirmDocumentReplacement?: ConfirmDocumentReplacement;
  initialDocument?: TemplateEditorInitialDocument;
  mode?: TemplateEditorMode;
  onModeChange?: (mode: TemplateEditorMode) => void;
  onSave?: TemplateEditorSaveCallback;
  style?: CSSProperties;
  templateCatalog?: TemplateCatalogProvider;
  theme?: ThemeOptions;
  typefaceSources?: readonly TypefaceSource[];
}
