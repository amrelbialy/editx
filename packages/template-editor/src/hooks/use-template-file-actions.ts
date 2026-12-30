import type { EditxEngine, PortableArchiveMissingResource } from "@editx/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TemplateEditorProps, TemplateEditorSavePayload } from "../template-editor.types";
import { downloadFile, safeFilename, toArrayBuffer } from "../utils/download-file";
import { exportTemplatePages, type TemplatePageExportTarget } from "../utils/export-pages";
import { useConversionActions } from "./use-conversion-actions";
import type { useDocumentReplacement } from "./use-document-replacement";

interface ArchiveReview {
  readonly missing: readonly PortableArchiveMissingResource[];
}

function normalizeError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export function useTemplateFileActions(
  engine: EditxEngine | null,
  options: TemplateEditorProps,
  replacement: ReturnType<typeof useDocumentReplacement>,
) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [archiveReview, setArchiveReview] = useState<ArchiveReview | null>(null);
  const busyRef = useRef(false);
  const engineRef = useRef(engine);
  const importController = useRef<AbortController | null>(null);
  const importGeneration = useRef(0);
  const pendingArchive = useRef<{
    engine: EditxEngine;
    bytes: Uint8Array;
    changed: () => boolean;
    dispose: () => void;
  } | null>(null);
  useEffect(() => {
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      importGeneration.current += 1;
      importController.current?.abort();
      importController.current = null;
      busyRef.current = false;
    };
  }, [engine]);

  useEffect(
    () => () => {
      pendingArchive.current?.dispose();
      pendingArchive.current = null;
    },
    [],
  );

  const start = useCallback(() => {
    if (!engine || busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    return true;
  }, [engine]);

  const finish = useCallback(() => {
    busyRef.current = false;
    setBusy(false);
  }, []);

  const exportDesign = useCallback(() => {
    if (!engine || !start()) return;
    try {
      const filename = safeFilename(engine.document.getMetadata().name);
      downloadFile(
        new Blob([engine.document.saveToString()], { type: "application/json" }),
        `${filename}.editx.json`,
      );
    } catch (cause) {
      setError(normalizeError(cause));
    } finally {
      finish();
    }
  }, [engine, finish, start]);

  const save = useCallback(async () => {
    if (!engine) return;
    if (!options.onSave) {
      exportDesign();
      return;
    }
    if (!start()) return;
    try {
      const payload: TemplateEditorSavePayload = {
        kind: "editx-document-json",
        documentId: engine.document.getId(),
        json: engine.document.saveToString(),
      };
      await options.onSave(payload);
    } catch (cause) {
      setError(normalizeError(cause));
    } finally {
      finish();
    }
  }, [engine, exportDesign, finish, options.onSave, start]);

  const exportImages = useCallback(
    async (target: TemplatePageExportTarget, format: "png" | "jpeg" | "webp") => {
      if (!engine || !start()) return;
      try {
        await exportTemplatePages(engine, target, { format });
      } catch (cause) {
        setError(normalizeError(cause));
        throw normalizeError(cause);
      } finally {
        finish();
      }
    },
    [engine, finish, start],
  );

  const exportArchive = useCallback(async () => {
    if (!engine || !start()) return;
    let dispose: (() => void) | undefined;
    try {
      let changed = false;
      const unsubscribe = engine.document.onChanged(() => {
        changed = true;
      });
      dispose = unsubscribe;
      const result = await engine.document.saveToPortableArchive({ mode: "allow-partial" });
      if (engineRef.current !== engine || changed)
        throw new Error("The document changed during archive export. Please try again.");
      const missing = result.report.resources.missing;
      if (missing.length === 0) {
        downloadFile(
          new Blob([toArrayBuffer(result.bytes)], { type: "application/vnd.editx+zip" }),
          `${safeFilename(engine.document.getMetadata().name)}.editx`,
        );
        unsubscribe();
        return;
      }
      pendingArchive.current?.dispose();
      pendingArchive.current = {
        engine,
        bytes: result.bytes,
        changed: () => changed,
        dispose: unsubscribe,
      };
      dispose = undefined;
      setArchiveReview({ missing });
    } catch (cause) {
      setError(normalizeError(cause));
    } finally {
      dispose?.();
      finish();
    }
  }, [engine, finish, start]);

  const confirmPartialArchive = useCallback(() => {
    const pending = pendingArchive.current;
    if (!pending) return;
    try {
      if (engineRef.current !== pending.engine || pending.changed())
        throw new Error("The document changed during archive export. Please export again.");
      downloadFile(
        new Blob([toArrayBuffer(pending.bytes)], { type: "application/vnd.editx+zip" }),
        `${safeFilename(pending.engine.document.getMetadata().name)}-partial.editx`,
      );
    } catch (cause) {
      setError(normalizeError(cause));
    } finally {
      pending.dispose();
      pendingArchive.current = null;
      setArchiveReview(null);
    }
  }, []);

  const cancelArchive = useCallback(() => {
    pendingArchive.current?.dispose();
    pendingArchive.current = null;
    setArchiveReview(null);
  }, []);

  const importFile = useCallback(
    async (file: File) => {
      if (!engine || replacement.busy || !start()) return;
      const operation = ++importGeneration.current;
      importController.current?.abort();
      const controller = new AbortController();
      importController.current = controller;
      try {
        await replacement.run(
          { reason: "import", fileName: file.name },
          async (signal) => {
            const bytes = await file.arrayBuffer();
            if (
              signal.aborted ||
              operation !== importGeneration.current ||
              engineRef.current !== engine
            ) {
              throw new Error("Import canceled.");
            }
            if (/\.editx$/i.test(file.name)) {
              return { type: "archive", bytes: new Uint8Array(bytes) };
            }
            if (/\.(editx\.)?json$/i.test(file.name)) {
              return { type: "json", json: new TextDecoder().decode(bytes) };
            }
            throw new Error("Choose an .editx archive or .editx.json design file.");
          },
          controller.signal,
        );
      } catch (cause) {
        if (operation === importGeneration.current && !controller.signal.aborted) {
          setError(normalizeError(cause));
        }
      } finally {
        if (operation === importGeneration.current) {
          importController.current = null;
          finish();
        }
      }
    },
    [engine, finish, replacement, start],
  );

  const conversion = useConversionActions(
    engine,
    options.fileFormats,
    replacement,
    start,
    finish,
    (cause) => setError(normalizeError(cause)),
  );

  return {
    archiveReview,
    busy: busy || replacement.busy,
    cancelArchive,
    confirmPartialArchive,
    error,
    conversion,
    exportArchive,
    exportDesign,
    exportImages,
    importFile,
    save,
  };
}
