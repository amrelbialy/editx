import type { EditxEngine } from "@editx/engine";
import { useCallback, useEffect, useRef } from "react";
import { useTranslation } from "../properties/i18n-context";
import { canCropLayer } from "../utils/can-crop-layer";

export function useLayerCrop(
  engine: EditxEngine | null,
  selectedId: number | undefined,
  run: (action: () => void) => void,
) {
  const targetRef = useRef<number | null>(null);
  const { t } = useTranslation();

  const cancel = useCallback(() => {
    if (targetRef.current !== null && engine?.editor.getEditMode() === "Crop") {
      engine.editor.cancelCrop();
    }
    targetRef.current = null;
  }, [engine]);

  useEffect(() => {
    if (!engine) return;
    const offSelection = engine.block.onSelectionChanged((ids) => {
      if (targetRef.current !== null && (ids.length !== 1 || ids[0] !== targetRef.current)) {
        cancel();
      }
    });
    const offMode = engine.onEditModeChanged(({ mode }) => {
      if (mode === "Crop") return;
      targetRef.current = null;
    });
    return () => {
      offSelection();
      offMode();
    };
  }, [engine, cancel]);

  const start = () => {
    if (!engine || selectedId === undefined) return false;
    run(() => {
      const editor = engine.editor;
      if (editor.getEditMode() === "Crop" && targetRef.current === selectedId) return;
      if (!canCropLayer(engine, selectedId)) {
        throw new Error(t("inspector.cropUnavailable"));
      }
      targetRef.current = selectedId;
      editor.setEditMode("Crop", { blockId: selectedId });
      if (!editor.getCropVisualDimensions()) {
        cancel();
        throw new Error(t("inspector.cropUnavailable"));
      }
    });
    return targetRef.current === selectedId;
  };

  return { start, cancel };
}
