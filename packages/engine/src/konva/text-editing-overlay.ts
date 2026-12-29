import { getSelectionOffsets } from "../block/lexical-bridge";
import type { EditxEngine } from "../editx-engine";
import { focusTextEditingInput, registerTextEditingInput } from "./text-editing-input";
import {
  drawTextEditingSelection,
  positionTextEditingOverlay,
  textEditingInputStyles,
} from "./text-editing-overlay-layout";

type Selection = { from: number; to: number };

export interface TextEditingOverlayOptions {
  /** Accessible name of the editable text box. */
  label: string;
  /** Viewport client coordinates from onBlockDoubleClick. */
  clickPosition?: { x: number; y: number } | null;
  onSelectionChange?: (selection: Selection | null) => void;
  onClose: () => void;
  /** Host permission in addition to the block's text editing capability. */
  canEdit?: () => boolean;
  /** Other elements that can take focus without ending the session. */
  keepFocusWithin?: (target: Element) => boolean;
}

const mountedOverlays = new WeakMap<EditxEngine, () => void>();

/**
 * Mounts the shared inline text editor. The host's origin must coincide with
 * the Konva viewport, and it must establish a positioned containing block.
 * Returns null if the block is not currently editable or rendered.
 */
export function mountTextEditingOverlay(
  engine: EditxEngine,
  host: HTMLElement,
  blockId: number,
  options: TextEditingOverlayOptions,
): { element: HTMLElement; dispose: () => void } | null {
  const canEdit = () => {
    if (
      !engine.editor.isCanvasInteractionEnabled() ||
      !engine.block.exists(blockId) ||
      engine.block.getType(blockId) !== "text" ||
      options.canEdit?.() === false
    )
      return false;
    const capabilities = engine.block.getEffectiveCapabilities(blockId);
    return capabilities.selectable && capabilities.textEditable;
  };
  if (!canEdit()) return null;

  const document = host.ownerDocument;
  const overlay = document.createElement("div");
  overlay.dataset.textEditorOverlay = "";
  overlay.dataset.testid = "text-editor-overlay";
  Object.assign(overlay.style, {
    position: "absolute",
    top: "0",
    left: "0",
    display: "flex",
    flexDirection: "column",
    transformOrigin: "top left",
    zIndex: "50",
    borderRadius: "2px",
    boxSizing: "border-box",
    pointerEvents: "auto",
  });
  const initialScale = positionTextEditingOverlay(engine, blockId, overlay);
  if (initialScale === null) return null;

  mountedOverlays.get(engine)?.();
  const session = engine.block.beginTextEditing(blockId);
  const editor = session.getEditor();
  const input = document.createElement("div");
  input.dataset.editxTextInput = "";
  input.contentEditable = "true";
  input.setAttribute("role", "textbox");
  input.setAttribute("aria-multiline", "true");
  input.setAttribute("aria-label", options.label);
  Object.assign(input.style, {
    outline: "none",
    minHeight: "1em",
    cursor: "text",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    caretColor: "transparent",
  });
  const style = document.createElement("style");
  style.textContent = textEditingInputStyles;
  const selectionLayer = document.createElement("div");
  selectionLayer.setAttribute("aria-hidden", "true");
  Object.assign(selectionLayer.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
  });
  overlay.append(style, input, selectionLayer);
  host.append(overlay);
  engine.block.setTransformerEnabled(false);

  const view = document.defaultView;
  let frame: number | undefined;
  let disposed = false;
  let selection: Selection | null = null;
  const unsubscribers: (() => void)[] = [];
  function dispose() {
    if (disposed) return;
    disposed = true;
    mountedOverlays.delete(engine);
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
    for (const unsubscribe of unsubscribers) unsubscribe();
    if (engine.block.getTextEditingSession(blockId) === session)
      engine.block.endTextEditing(blockId);
    editor.setRootElement(null);
    overlay.remove();
    engine.block.setTransformerEnabled(true);
  }
  function close() {
    if (disposed) return;
    dispose();
    options.onSelectionChange?.(null);
    options.onClose();
  }
  const requestClose = () => queueMicrotask(close);
  function update() {
    frame = undefined;
    if (disposed) return;
    if (!canEdit() || engine.block.getTextEditingSession(blockId) !== session) {
      close();
      return;
    }
    const scale = positionTextEditingOverlay(engine, blockId, overlay);
    if (scale === null) {
      close();
      return;
    }
    drawTextEditingSelection(engine, blockId, selectionLayer, selection, scale);
  }
  function scheduleUpdate() {
    if (!disposed && frame === undefined) frame = view?.requestAnimationFrame(update);
  }

  const onOutsidePointerDown = (event: PointerEvent) => {
    const target = event.composedPath()[0];
    if (
      !(target instanceof Element) ||
      overlay.contains(target) ||
      options.keepFocusWithin?.(target)
    )
      return;
    close();
  };
  host.getRootNode().addEventListener("pointerdown", onOutsidePointerDown as EventListener, true);
  const eventRoot = host.getRootNode();
  const resizeObserver =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleUpdate);
  resizeObserver?.observe(host);
  unsubscribers.push(
    () => eventRoot.removeEventListener("pointerdown", onOutsidePointerDown as EventListener, true),
    () => resizeObserver?.disconnect(),
    registerTextEditingInput(editor, input, {
      canStyle: () => canEdit() && engine.block.getEffectiveCapabilities(blockId).styleEditable,
      keepFocusWithin: options.keepFocusWithin,
      close: requestClose,
    }),
    editor.registerUpdateListener(({ editorState }) => {
      const next = getSelectionOffsets(editorState);
      // A formatting control can take browser focus; keep the last text range for it.
      if (next && (selection?.from !== next.from || selection?.to !== next.to)) {
        selection = next;
        options.onSelectionChange?.(next);
      }
      scheduleUpdate();
    }),
    engine.onPanChanged(scheduleUpdate),
    engine.onZoomChanged(scheduleUpdate),
    engine.onBlockTransform(scheduleUpdate),
    engine.onActivePageChanged(requestClose),
    engine.onEditModeChanged(({ mode }) => {
      if (mode !== "Transform" && mode !== "Text") requestClose();
    }),
    engine.block.onSelectionChanged((ids) => {
      if (!ids.includes(blockId)) requestClose();
    }),
    engine.block.onStateChanged([], scheduleUpdate),
    () => engine.off("_scene:replacing", requestClose),
  );
  engine.on("_scene:replacing", requestClose);
  mountedOverlays.set(engine, close);
  editor.setRootElement(input);
  focusTextEditingInput(editor, input, options.clickPosition);
  return { element: overlay, dispose };
}
