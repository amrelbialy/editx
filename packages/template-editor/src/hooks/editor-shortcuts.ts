import type { EditxEngine } from "@editx/engine";
import type { KeyboardEvent } from "react";
import type { TemplateEditorMode } from "../template-editor.types";
import { performLayerAction } from "./layer-actions";
import type { LayerRow } from "./use-document-navigation";

export function handleEditorShortcut(
  event: KeyboardEvent<HTMLDivElement>,
  engine: EditxEngine,
  layers: readonly LayerRow[] | undefined,
  run: (action: () => void) => void,
  mode: TemplateEditorMode = "creator",
) {
  const { target } = event;
  if (
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.altKey ||
    !(target instanceof HTMLElement) ||
    !event.currentTarget.contains(target) ||
    target.isContentEditable ||
    target.closest(
      "input, textarea, select, [role='menu'], [role='textbox'], [role='listbox'], [role='option']",
    )
  ) {
    return;
  }

  const key = event.key.toLowerCase();
  const modified = event.ctrlKey || event.metaKey;
  if (engine.editor.getEditMode() === "Crop") {
    if (!modified && key === "escape") {
      event.preventDefault();
      run(() => engine.editor.cancelCrop());
    }
    return;
  }
  const action =
    mode === "creator" && modified && key === "d"
      ? "duplicate"
      : mode === "creator" && !modified && (key === "delete" || key === "backspace")
        ? "delete"
        : null;
  if (action) {
    if (!layers) return;
    const activeLayers = new Set(layers.map(({ id }) => id));
    const ids = engine.block.findAllSelected().filter((id) => activeLayers.has(id));
    if (!ids.length) return;
    event.preventDefault();
    if (!event.repeat) run(() => performLayerAction(engine, action, ids));
  } else if (mode !== "preview" && modified && (key === "z" || key === "y")) {
    event.preventDefault();
    run(() => {
      if (key === "y" || event.shiftKey) engine.editor.redo();
      else engine.editor.undo();
    });
  } else if (!modified && event.shiftKey && event.code === "Digit2") {
    event.preventDefault();
    run(() => engine.editor.setZoom(1));
  } else if (!modified && ["+", "=", "-", "0"].includes(key)) {
    event.preventDefault();
    run(() => {
      if (key === "0") engine.editor.fitToScreen();
      else if (key === "-") engine.editor.zoomOut();
      else engine.editor.zoomIn();
    });
  }
}
