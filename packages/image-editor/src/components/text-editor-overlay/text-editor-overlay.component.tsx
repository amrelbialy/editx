import type { EditxEngine } from "@editx/engine";
import { mountTextEditingOverlay } from "@editx/engine/konva";
import {
  createLexicalComposerContext,
  LexicalComposerContext,
} from "@lexical/react/LexicalComposerContext";
import type React from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "../../i18n/i18n-context";
import { useImageEditorStore } from "../../store/image-editor-store";
import { ToolbarPlugin } from "./plugins/toolbar-plugin";

export interface TextEditorOverlayProps {
  engine: EditxEngine;
  blockId: number;
  clickScreenPos?: { x: number; y: number } | null;
  onClose: () => void;
}

export const TextEditorOverlay: React.FC<TextEditorOverlayProps> = (props) => {
  const { engine, blockId, clickScreenPos, onClose } = props;
  const host = useRef<HTMLDivElement>(null);

  const { t } = useTranslation();
  const setRange = useImageEditorStore((state) => state.setTextSelectionRange);

  const [toolbar, setToolbar] = useState<{
    element: HTMLElement;
    context: React.ContextType<typeof LexicalComposerContext>;
  } | null>(null);
  const [zoom, setZoom] = useState(() => engine.editor.getZoom());

  const label = t("action.editText");
  useLayoutEffect(() => {
    if (!host.current) return;
    const mounted = mountTextEditingOverlay(engine, host.current, blockId, {
      label,
      clickPosition: clickScreenPos,
      onClose,
      onSelectionChange: setRange,
      keepFocusWithin: (target) =>
        !!target.closest("[data-text-toolbar], [data-radix-popper-content-wrapper], [role=dialog]"),
    });
    const session = engine.block.getTextEditingSession(blockId);
    if (!mounted || !session) {
      onClose();
      return;
    }
    setToolbar({
      element: mounted.element,
      context: [session.getEditor(), createLexicalComposerContext(null, null)],
    });
    setZoom(engine.editor.getZoom());
    const unsubscribe = engine.onZoomChanged(setZoom);
    return () => {
      unsubscribe();
      mounted.dispose();
    };
  }, [engine, blockId, clickScreenPos, label, onClose, setRange]);

  return (
    <div ref={host} className="pointer-events-none absolute inset-0">
      {toolbar &&
        createPortal(
          <LexicalComposerContext.Provider value={toolbar.context}>
            <ToolbarPlugin zoom={zoom} />
          </LexicalComposerContext.Provider>,
          toolbar.element,
        )}
    </div>
  );
};
