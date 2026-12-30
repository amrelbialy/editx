import type { EditxEngine } from "@editx/engine";
import { useEffect, useRef, useState } from "react";
import type {
  FileFormatReport,
  TemplateFileFormats,
  TemplatePdfPageScope,
} from "../file-formats.types";
import { en } from "../i18n/en";
import { downloadFile } from "../utils/download-file";
import type { useDocumentReplacement } from "./use-document-replacement";

export function useConversionActions(
  engine: EditxEngine | null,
  formats: TemplateFileFormats | undefined,
  replacement: ReturnType<typeof useDocumentReplacement>,
  start: () => boolean,
  finish: () => void,
  onError: (cause: unknown) => void,
) {
  const pending = useRef<AbortController | null>(null);
  const replacementVersion = useRef(0);
  const [report, setReport] = useState<FileFormatReport | null>(null);

  useEffect(() => {
    setReport(null);
    const unsubscribe = engine?.document.onChanged((event) => {
      if (event?.origin === "load" || event?.origin === "create") {
        replacementVersion.current += 1;
        setReport(null);
      }
    });
    return () => {
      pending.current?.abort();
      unsubscribe?.();
    };
  }, [engine]);

  const run = async (action: (signal: AbortSignal) => Promise<FileFormatReport | undefined>) => {
    if (replacement.busy || !start()) return;
    const controller = new AbortController();
    pending.current = controller;
    try {
      const result = await action(controller.signal);
      if (result && !controller.signal.aborted) {
        setReport({ ...result, warnings: [...new Set(result.warnings)] });
        return true;
      }
    } catch (cause) {
      if (!controller.signal.aborted) onError(cause);
    } finally {
      if (!controller.signal.aborted) finish();
      if (pending.current === controller) pending.current = null;
    }
  };

  if (!engine || !formats) return undefined;
  const downloadExport = (exporter: () => ReturnType<TemplateFileFormats["exportFile"]>) =>
    run(async (signal) => {
      const version = replacementVersion.current;
      const { file, filename, warnings } = await exporter();
      if (signal.aborted) return undefined;
      if (version !== replacementVersion.current) throw new Error(en.conversionDocumentChanged);
      downloadFile(file, filename);
      return { operation: "export", filename, warnings };
    });
  const exportPdf = formats.exportPdf?.bind(formats);
  const importSvgAsImage = formats.importSvgAsImage?.bind(formats);
  const importDocument = (file: File, importer: TemplateFileFormats["importFile"]) =>
    run(async (signal) => {
      let warnings: readonly string[] = [];
      const loaded = await replacement.run(
        { reason: "import", fileName: file.name },
        async (replacementSignal) => {
          const result = await importer(file, replacementSignal);
          warnings = result.warnings;
          return result.document;
        },
        signal,
      );
      return loaded ? { operation: "import", filename: file.name, warnings } : undefined;
    });
  return {
    report,
    dismissWarning: (warning?: string) =>
      setReport(
        (current) =>
          current && {
            ...current,
            warnings:
              warning === undefined ? [] : current.warnings.filter((item) => item !== warning),
          },
      ),
    importFile: (file: File) => importDocument(file, formats.importFile.bind(formats)),
    importSvgAsImage: importSvgAsImage
      ? (file: File) => importDocument(file, importSvgAsImage)
      : undefined,
    exportFile: (format: "pptx" | "svg") =>
      downloadExport(() => formats.exportFile(engine, format)),
    exportPdf: exportPdf
      ? (scope: TemplatePdfPageScope) => downloadExport(() => exportPdf(engine, scope))
      : undefined,
  };
}
