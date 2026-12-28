import type { EditxEngine } from "@editx/engine";
import type { ThemeOptions } from "@editx/ui";
import type { CSSProperties } from "react";

export interface TemplateEditorHandle {
  readonly engine: EditxEngine;
}

export interface TemplateEditorLifecycleOptions {
  onReady?: (handle: TemplateEditorHandle) => void;
  onError?: (error: Error) => void;
}

export interface TemplateEditorProps extends TemplateEditorLifecycleOptions {
  className?: string;
  style?: CSSProperties;
  theme?: ThemeOptions;
}
