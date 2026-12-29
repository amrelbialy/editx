import type { EditxEngine } from "@editx/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ConfirmDocumentReplacement,
  ConfirmDocumentReplacementRequest,
  MaybePromise,
  TemplateEditorInitialDocument,
} from "../template-editor.types";

function defaultConfirmation(request: ConfirmDocumentReplacementRequest): boolean {
  const subject = request.reason === "import" ? "Importing" : `Opening "${request.template.label}"`;
  return window.confirm(`${subject} replaces the current document. Continue?`);
}

export function useDocumentReplacement(
  engine: EditxEngine | null,
  confirmReplacement?: ConfirmDocumentReplacement,
) {
  const busyRef = useRef(false);
  const confirmRef = useRef(confirmReplacement);
  const controllerRef = useRef<AbortController | null>(null);
  const dirtyRef = useRef(false);
  const engineRef = useRef<EditxEngine | null>(null);
  const generationRef = useRef(0);
  const [busy, setBusy] = useState(false);
  confirmRef.current = confirmReplacement;

  useEffect(() => {
    const generation = ++generationRef.current;
    engineRef.current = engine;
    dirtyRef.current = false;
    setBusy(false);
    if (!engine) return;
    const unsubscribe = engine.document.onChanged(() => {
      dirtyRef.current = true;
    });
    return () => {
      unsubscribe();
      if (generation !== generationRef.current) return;
      generationRef.current += 1;
      engineRef.current = null;
      controllerRef.current?.abort();
      controllerRef.current = null;
      busyRef.current = false;
    };
  }, [engine]);

  const run = useCallback(
    async (
      request: ConfirmDocumentReplacementRequest,
      prepare: (signal: AbortSignal) => MaybePromise<TemplateEditorInitialDocument>,
      signal?: AbortSignal,
    ) => {
      const currentEngine = engineRef.current;
      if (!currentEngine || busyRef.current || signal?.aborted) return false;
      const generation = generationRef.current;
      const controller = new AbortController();
      let loading = false;
      const release = () => {
        if (generation === generationRef.current && controllerRef.current === controller) {
          controllerRef.current = null;
          busyRef.current = false;
          setBusy(false);
        }
      };
      const abort = () => {
        controller.abort();
        if (!loading) release();
      };
      signal?.addEventListener("abort", abort, { once: true });
      controllerRef.current = controller;
      busyRef.current = true;
      setBusy(true);
      const hasCurrentEngine = () =>
        generation === generationRef.current && engineRef.current === currentEngine;
      const canLoad = () => hasCurrentEngine() && !controller.signal.aborted;
      try {
        const document = await prepare(controller.signal);
        if (!canLoad()) return false;
        if (dirtyRef.current) {
          const accepted = await (confirmRef.current ?? defaultConfirmation)(request);
          if (!accepted || !canLoad()) return false;
        }
        // Engine loading cannot be canceled once it begins.
        loading = true;
        if (document.type === "json") {
          await currentEngine.document.loadFromString(document.json);
        } else {
          await currentEngine.document.loadFromArchive(document.bytes);
        }
        if (!hasCurrentEngine()) return false;
        currentEngine.block.deselectAll();
        currentEngine.clearHistory();
        currentEngine.editor.fitToScreen();
        dirtyRef.current = false;
        return true;
      } finally {
        signal?.removeEventListener("abort", abort);
        release();
      }
    },
    [],
  );

  const replace = useCallback(
    (
      document: TemplateEditorInitialDocument,
      request: ConfirmDocumentReplacementRequest,
      signal?: AbortSignal,
    ) => run(request, () => document, signal),
    [run],
  );

  return { busy, replace, run };
}
