import type { EditxEngine } from "@editx/engine";
import type { TemplateEditorInitialDocument } from "./template-editor.types";

export type TemplatePdfPageScope = "current" | "all";

interface FileExportResult {
  file: Blob;
  filename: string;
  warnings: readonly string[];
}

type FileImporter = (
  file: File,
  signal: AbortSignal,
) => Promise<{ document: TemplateEditorInitialDocument; warnings: readonly string[] }>;

/** Host-provided converter for PPTX and SVG interchange and optional PDF export. */
export interface TemplateFileFormats {
  importFile: FileImporter;
  /** Explicitly import an SVG as one raster image instead of editable layers. */
  importSvgAsImage?: FileImporter;
  exportFile(engine: EditxEngine, format: "pptx" | "svg"): Promise<FileExportResult>;
  exportPdf?(engine: EditxEngine, scope: TemplatePdfPageScope): Promise<FileExportResult>;
}

export interface FileFormatReport {
  operation: "import" | "export";
  filename: string;
  warnings: readonly string[];
}
