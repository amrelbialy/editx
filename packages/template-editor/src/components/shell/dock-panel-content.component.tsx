import type { EditxEngine } from "@editx/engine";
import type React from "react";
import type { DockEntry } from "../../config/default-config";
import type { FileFormatReport } from "../../file-formats.types";
import type { LayerRow } from "../../hooks/use-document-navigation";
import type { useDocumentReplacement } from "../../hooks/use-document-replacement";
import type { HostedPresetCatalogState } from "../../hooks/use-hosted-preset-catalog";
import type {
  AssetSource,
  TemplateCatalogProvider,
  TemplateEditorMode,
} from "../../template-editor.types";
import { AssetsPanel } from "../panels/assets-panel.component";
import { DocumentPanel } from "../panels/document-panel.component";
import { LayersPanel } from "../panels/layers-panel.component";
import type { PageSettingsView } from "../panels/page-settings/page-settings-panel.component";
import { PersonalizationPanel } from "../panels/personalization-panel.component";
import { ShapesPanel } from "../panels/shapes-panel.component";
import { TemplatesPanel } from "../panels/templates-panel.component";
import { TextPanel } from "../panels/text-panel.component";
import { VariablesPanel } from "../panels/variables-panel.component";

interface DockPanelContentProps {
  engine: EditxEngine;
  navigation: {
    pages: readonly { id: number; ordinalLabel: string; name: string }[];
    activePageId: number | null;
    selectedPageId: number | null;
    layers: readonly LayerRow[];
  };
  mode: TemplateEditorMode;
  panel: Exclude<DockEntry["id"], "inspector">;
  documentRequest: { view: PageSettingsView; id: number };
  conversionReport?: FileFormatReport | null;
  onDismissConversionWarning?: (warning?: string) => void;
  assetSources: readonly AssetSource[];
  templateCatalog?: TemplateCatalogProvider;
  presetCatalog: HostedPresetCatalogState;
  replacement: ReturnType<typeof useDocumentReplacement>;
  run: (action: () => void) => void;
  onNavigatePage: (id: number, blockId?: number) => void;
  onAddPage?: () => void;
}

/** Routes the active dock entry to its side-panel content. */
export const DockPanelContent: React.FC<DockPanelContentProps> = (props) => {
  const { engine, navigation, mode, panel, assetSources, run } = props;

  if (mode === "personalization") {
    return <PersonalizationPanel engine={engine} run={run} sources={assetSources} />;
  }
  if (mode === "creator") {
    switch (panel) {
      case "templates":
        return <TemplatesPanel provider={props.templateCatalog} replacement={props.replacement} />;
      case "layers":
        return (
          <LayersPanel
            engine={engine}
            pages={navigation.pages}
            activePageId={navigation.activePageId}
            selectedPageId={navigation.selectedPageId}
            layers={navigation.layers}
            run={run}
            onNavigatePage={props.onNavigatePage}
            onAddPage={props.onAddPage}
          />
        );
      case "document":
        return navigation.activePageId === null ? null : (
          <DocumentPanel
            engine={engine}
            pageId={navigation.activePageId}
            run={run}
            request={props.documentRequest}
            conversionReport={props.conversionReport}
            onDismissConversionWarning={props.onDismissConversionWarning}
          />
        );
      case "text":
        return <TextPanel engine={engine} run={run} presetCatalog={props.presetCatalog} />;
      case "shapes":
        return <ShapesPanel engine={engine} run={run} presetCatalog={props.presetCatalog} />;
      case "images":
        return <AssetsPanel engine={engine} run={run} sources={assetSources} />;
      case "variables":
        return <VariablesPanel engine={engine} run={run} onNavigate={props.onNavigatePage} />;
    }
  }
  return null;
};
