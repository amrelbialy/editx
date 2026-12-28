import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { TemplateEditor } from "./template-editor";
import type { TemplateEditorHandle, TemplateEditorProps } from "./template-editor.types";

export type CreateTemplateEditorOptions = Omit<TemplateEditorProps, "className" | "style">;
export type UpdateTemplateEditorOptions = Partial<
  Omit<CreateTemplateEditorOptions, "initialDocument">
>;

export interface TemplateEditorInstance {
  readonly engine: TemplateEditorHandle["engine"] | null;
  update(options: UpdateTemplateEditorOptions): void;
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
  let currentOptions = { ...options };
  let engine: TemplateEditorHandle["engine"] | null = null;
  let destroyed = false;

  const render = () =>
    root.render(
      createElement(TemplateEditor, {
        ...currentOptions,
        onReady(handle) {
          if (destroyed) return;
          engine = handle.engine;
          currentOptions.onReady?.(handle);
        },
        onError(error) {
          if (!destroyed) currentOptions.onError?.(error);
        },
      }),
    );
  render();

  return {
    get engine() {
      return engine;
    },
    update(nextOptions) {
      if (destroyed) return;
      currentOptions = { ...currentOptions, ...nextOptions };
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      engine = null;
      root.unmount();
    },
  };
}
