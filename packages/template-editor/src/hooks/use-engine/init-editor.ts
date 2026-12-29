import type { EditxEngine } from "@editx/engine";
import { EDITX_TEMPLATE_KIND, installEditorPlugins } from "@editx/engine";
import { createEngine } from "@editx/engine/konva";
import type { RefObject } from "react";
import { registerHostAssetSources } from "../../sources/register-host-asset-sources";
import type { TemplateEditorHandle, TemplateEditorProps } from "../../template-editor.types";

export interface EditorSnapshot {
  canRedo: boolean;
  canUndo: boolean;
  zoom: number;
}

export interface TemplateEditorGenerationObserver {
  loading(): void;
  snapshot(snapshot: EditorSnapshot): void;
  ready(engine: EditxEngine, snapshot: EditorSnapshot): void;
  error(error: Error): void;
}

export interface TemplateEditorGeneration {
  cancel(): void;
}

function normalizeError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error(typeof error === "string" ? error : "Template editor initialization failed.");
}

function callSafely(callback: (() => void) | undefined): void {
  try {
    callback?.();
  } catch {
    // Consumer callbacks are isolated from package-owned initialization.
  }
}

function readSnapshot(engine: EditxEngine): EditorSnapshot {
  return {
    canRedo: engine.canRedo(),
    canUndo: engine.canUndo(),
    zoom: engine.editor.getZoom(),
  };
}

export function createTemplateEditorGeneration(
  canvasElement: HTMLElement,
  callbacks: RefObject<TemplateEditorProps>,
  observer: TemplateEditorGenerationObserver,
): TemplateEditorGeneration {
  const initialDocument = callbacks.current.initialDocument;
  let engine: EditxEngine | undefined;
  let canceled = false;
  let disposed = false;
  let initialized = false;
  let unsubscribeHistory: (() => void) | undefined;
  let unsubscribeZoom: (() => void) | undefined;

  const unsubscribe = () => {
    unsubscribeHistory?.();
    unsubscribeZoom?.();
    unsubscribeHistory = undefined;
    unsubscribeZoom = undefined;
  };
  const dispose = () => {
    if (!engine || disposed) return;
    disposed = true;
    unsubscribe();
    engine.dispose();
  };

  const attachEngine = async (createdEngine: EditxEngine | undefined) => {
    if (!createdEngine) return;
    engine = createdEngine;
    if (canceled) {
      dispose();
      return;
    }

    const publishSnapshot = () => {
      if (initialized) observer.snapshot(readSnapshot(createdEngine));
    };
    unsubscribeHistory = createdEngine.onHistoryChanged(publishSnapshot);
    unsubscribeZoom = createdEngine.onZoomChanged(publishSnapshot);

    registerHostAssetSources(createdEngine.asset, () => callbacks.current.assetSources);
    await installEditorPlugins(callbacks.current.plugins ?? [], { asset: createdEngine.asset });
    if (canceled) {
      dispose();
      return;
    }

    await createdEngine.scene.create({ width: 1080, height: 1350 });
    if (canceled) {
      dispose();
      return;
    }

    createdEngine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Untitled template", description: "", tags: [], preview: null },
    });
    createdEngine.editor.setPageViewMode("vertical-pages");
    if (initialDocument?.type === "json") {
      await createdEngine.document.loadFromString(initialDocument.json);
    } else if (initialDocument?.type === "archive") {
      await createdEngine.document.loadFromArchive(initialDocument.bytes);
    }
    if (canceled) {
      dispose();
      return;
    }
    createdEngine.clearHistory();
    const snapshot = readSnapshot(createdEngine);
    initialized = true;
    observer.snapshot(snapshot);
    observer.ready(createdEngine, snapshot);
    const handle: TemplateEditorHandle = { engine: createdEngine };
    callSafely(() => callbacks.current.onReady?.(handle));
  };

  const reportError = (error: unknown) => {
    dispose();
    if (canceled) return;
    const normalized = normalizeError(error);
    observer.error(normalized);
    callSafely(() => callbacks.current.onError?.(normalized));
  };

  observer.loading();
  void createEngine({
    container: canvasElement,
    typefaceResolver: (reference, signal, context) => {
      const source = callbacks.current.typefaceSources?.find(
        (candidate) => candidate.id === reference.sourceId,
      );
      if (!source) throw new Error(`Unknown typeface source "${reference.sourceId}".`);
      return source.resolve(reference, signal, context);
    },
  })
    .then(attachEngine)
    .catch(reportError);

  return {
    cancel() {
      canceled = true;
      unsubscribe();
      dispose();
    },
  };
}
