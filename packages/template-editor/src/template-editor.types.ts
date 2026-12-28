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
}

export interface AssetSource {
  readonly id: string;
  readonly label: string;
  list(
    request: SourceListRequest,
  ): SourceListResult<AssetSourceItem> | Promise<SourceListResult<AssetSourceItem>>;
  readonly resolve: ImageAssetResolver;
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
  mode?: TemplateEditorMode;
  onModeChange?: (mode: TemplateEditorMode) => void;
  style?: CSSProperties;
  theme?: ThemeOptions;
  typefaceSources?: readonly TypefaceSource[];
}
