import { EditxEngine } from "@editx/engine";
import type { RefObject } from "react";
import type { TemplateEditorHandle, TemplateEditorLifecycleOptions } from "./template-editor.types";

export interface TemplateEditorGeneration {
  cancel(): void;
}

export function normalizeError(error: unknown): Error {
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

export function createTemplateEditorGeneration(
  callbacks: RefObject<TemplateEditorLifecycleOptions>,
): TemplateEditorGeneration {
  const engine = new EditxEngine();
  let canceled = false;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    engine.dispose();
  };

  const initialize = async () => {
    await engine.scene.create({ width: 1080, height: 1080 });
    if (canceled) return;
    engine.clearHistory();
  };

  void initialize().then(
    () => {
      if (canceled) {
        dispose();
        return;
      }
      const handle: TemplateEditorHandle = { engine };
      callSafely(() => callbacks.current.onReady?.(handle));
    },
    (error: unknown) => {
      dispose();
      if (!canceled) {
        const normalized = normalizeError(error);
        callSafely(() => callbacks.current.onError?.(normalized));
      }
    },
  );

  return {
    cancel() {
      canceled = true;
      dispose();
    },
  };
}
