import { useCallback, useEffect, useRef, useState } from "react";
import type {
  TemplateCatalogItem,
  TemplateCatalogProvider,
  TemplateEditorInitialDocument,
} from "../template-editor.types";
import type { useDocumentReplacement } from "./use-document-replacement";

function validateDocument(value: unknown): TemplateEditorInitialDocument {
  if (!value || typeof value !== "object") throw new Error("The template document is malformed.");
  const candidate = value as { type?: unknown; json?: unknown; bytes?: unknown };
  if (candidate.type === "json" && typeof candidate.json === "string") {
    return { type: "json", json: candidate.json };
  }
  if (candidate.type === "archive" && candidate.bytes instanceof Uint8Array) {
    return { type: "archive", bytes: candidate.bytes };
  }
  throw new Error("The template document is malformed.");
}

export function useTemplateOpen(
  provider: TemplateCatalogProvider | undefined,
  replacement: ReturnType<typeof useDocumentReplacement>,
  onOpened: () => void,
) {
  const operationRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const providerRef = useRef(provider);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    providerRef.current = provider;
    operationRef.current += 1;
    setBusy(false);
    setError(null);
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [provider]);

  const open = useCallback(
    async (template: TemplateCatalogItem) => {
      const currentProvider = providerRef.current;
      if (!currentProvider || controllerRef.current) return;
      const operation = ++operationRef.current;
      const controller = new AbortController();
      controllerRef.current = controller;
      setBusy(true);
      setError(null);
      try {
        const replaced = await replacement.run(
          { reason: "template", template },
          async (signal) => {
            const received = await currentProvider.getDocument({
              templateId: template.id,
              signal,
            });
            return validateDocument(received);
          },
          controller.signal,
        );
        if (replaced && !controller.signal.aborted && operation === operationRef.current) {
          onOpened();
        }
      } catch (cause) {
        if (operation === operationRef.current && !controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : String(cause));
        }
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setBusy(false);
        }
      }
    },
    [onOpened, replacement],
  );

  return { busy, error, open };
}
