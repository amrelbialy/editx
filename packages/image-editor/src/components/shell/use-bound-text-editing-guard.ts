import type { EditxEngine } from "@editx/engine";
import { useEffect } from "react";
import { useImageEditorStore } from "../../store/image-editor-store";
import { canEditTextBlock } from "./can-edit-text-block";

export function useBoundTextEditingGuard(
  engine: EditxEngine | null,
  closeEditor: () => void,
): void {
  useEffect(() => {
    if (!engine) return;
    const closeIfDisallowed = () => {
      const blockId = useImageEditorStore.getState().editingTextBlockId;
      if (blockId !== null && !canEditTextBlock(engine, blockId)) closeEditor();
    };
    closeIfDisallowed();
    const stopDocument = engine.document.onChanged(closeIfDisallowed);
    const stopHistory = engine.onHistoryChanged(closeIfDisallowed);
    return () => {
      stopDocument();
      stopHistory();
    };
  }, [engine, closeEditor]);
}
