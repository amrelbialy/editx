import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { TemplateEditor } from "./template-editor";
import type { TemplateEditorHandle, TemplateEditorProps } from "./template-editor.types";

export interface CreateTemplateEditorOptions {
  onReady?: (handle: TemplateEditorHandle) => void;
  onError?: (error: Error) => void;
  theme?: TemplateEditorProps["theme"];
}

export interface TemplateEditorInstance {
  readonly engine: TemplateEditorHandle["engine"] | null;
  destroy(): void;
}

function resolveTarget(target: HTMLElement | string): HTMLElement {
  if (typeof target !== "string") {
    if (target instanceof HTMLElement) return target;
    throw new Error("createTemplateEditor: target must be an HTMLElement or CSS selector.");
  }

  let element: Element | null;
  try {
    element = document.querySelector(target);
  } catch {
    throw new Error(`createTemplateEditor: invalid selector "${target}".`);
  }
  if (!(element instanceof HTMLElement)) {
    throw new Error(`createTemplateEditor: target element not found for selector "${target}".`);
  }
  return element;
}

export function createTemplateEditor(
  target: HTMLElement | string,
  options: CreateTemplateEditorOptions = {},
): TemplateEditorInstance {
  const root: Root = createRoot(resolveTarget(target));
  let engine: TemplateEditorHandle["engine"] | null = null;
  let destroyed = false;

  root.render(
    createElement(TemplateEditor, {
      theme: options.theme,
      onReady(handle) {
        if (destroyed) return;
        engine = handle.engine;
        options.onReady?.(handle);
      },
      onError(error) {
        if (!destroyed) options.onError?.(error);
      },
    }),
  );

  return {
    get engine() {
      return engine;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      engine = null;
      root.unmount();
    },
  };
}
