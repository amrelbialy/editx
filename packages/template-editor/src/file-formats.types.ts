import type { EditxEngine } from "@editx/engine";
import type { TemplateEditorInitialDocument } from "./template-editor.types";

/** Host-provided converter for editable PPTX and SVG import and export. */
export interface TemplateFileFormats {
  importFile(
    file: File,
    signal: AbortSignal,
  ): Promise<{ document: TemplateEditorInitialDocument; warnings: readonly string[] }>;
  exportFile(
    engine: EditxEngine,
    format: "pptx" | "svg",
  ): Promise<{ file: Blob; filename: string; warnings: readonly string[] }>;
}

export interface FileFormatReport {
  operation: "import" | "export";
  filename: string;
  warnings: readonly string[];
}
