import type { EditxEngine } from "@editx/engine";
import { useCallback, useEffect, useState } from "react";
import type { DockEntry } from "../config/default-config";
import type { TemplateEditorMode, TemplateEditorProps } from "../template-editor.types";

type SetPanel = (panel: DockEntry["id"] | null) => void;

export function useTemplateEditorMode(
  props: TemplateEditorProps,
  engine: EditxEngine | null,
  setPanel: SetPanel,
) {
  const [uncontrolledMode, setUncontrolledMode] = useState<TemplateEditorMode>("creator");
  const mode = props.mode ?? uncontrolledMode;

  const requestModeChange = useCallback(
    (nextMode: TemplateEditorMode) => {
      if (props.mode === undefined) setUncontrolledMode(nextMode);
      props.onModeChange?.(nextMode);
    },
    [props.mode, props.onModeChange],
  );

  useEffect(() => {
    engine?.editor.setCanvasInteractionEnabled(mode !== "preview");
  }, [engine, mode]);

  useEffect(() => {
    setPanel(mode === "personalization" ? "personalize" : null);
  }, [mode, setPanel]);

  return {
    mode,
    onModeChange: props.mode === undefined || props.onModeChange ? requestModeChange : undefined,
  };
}
