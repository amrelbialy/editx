import type { EditxEngine } from "@editx/engine";
import { useEffect, useState } from "react";
import type { PageSettingsView } from "../components/panels/page-settings/page-settings-panel.component";
import type { PropertySidePanel } from "../properties/property-store";
import { useEditorPanel } from "../store/use-editor-panel";
import type { TemplateEditorProps } from "../template-editor.types";
import { useLayerCrop } from "./use-layer-crop";
import { usePropertyPanel } from "./use-property-panel";
import { useTemplateEditorMode } from "./use-template-editor-mode";

export function usePanelNavigation(
  props: TemplateEditorProps,
  engine: EditxEngine | null,
  selectedId: number | undefined,
  run: (action: () => void) => void,
) {
  const { panel, setPanel, togglePanel } = useEditorPanel();
  const { mode, onModeChange } = useTemplateEditorMode(props, engine, setPanel);
  const property = usePropertyPanel(engine, selectedId);
  const { start: startCrop, cancel: cancelCrop } = useLayerCrop(engine, selectedId, run);

  const [documentRequest, setDocumentRequest] = useState<{ view: PageSettingsView; id: number }>({
    view: "settings",
    id: 0,
  });

  const activePanel = mode === "preview" ? null : panel;
  const propertyPanel = activePanel === "inspector" ? property.panel : null;

  useEffect(() => {
    if (propertyPanel !== "crop") cancelCrop();
  }, [propertyPanel, cancelCrop]);

  const openProperty = (next: PropertySidePanel) => {
    if (next === "crop") {
      if (!startCrop()) return;
    } else {
      cancelCrop();
    }
    property.setPanel(next);
    if (next) setPanel("inspector");
  };

  return {
    mode,
    activePanel,
    propertyPanel,
    imageSrc: property.imageSrc,
    documentRequest,
    openProperty,
    toggleDockPanel: (id: Parameters<typeof togglePanel>[0]) => {
      openProperty(null);
      togglePanel(id);
    },
    openInspector: () => {
      openProperty(null);
      setPanel("inspector");
    },
    openDocument: (view: PageSettingsView) => {
      setDocumentRequest((current) => ({ view, id: current.id + 1 }));
      openProperty(null);
      setPanel("document");
    },
    onModeChange: onModeChange
      ? (next: Parameters<typeof onModeChange>[0]) => {
          openProperty(null);
          onModeChange(next);
        }
      : undefined,
  };
}
