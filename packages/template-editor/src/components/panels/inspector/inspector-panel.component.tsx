import type { EditxEngine } from "@editx/engine";
import type React from "react";
import type { useDocumentNavigation } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import type { PropertySidePanel } from "../../../properties/property-store";
import type { TypefaceSource } from "../../../template-editor.types";
import { PropertySidePanelView } from "../../property-panels/property-side-panel.component";
import { SidePanel } from "../../shell/side-panel.component";
import { PageSettingsPanel } from "../page-settings/page-settings-panel.component";
import { InspectorHeader } from "./inspector-header.component";
import { LayerInspector } from "./layer-inspector.component";

interface InspectorPanelProps {
  engine: EditxEngine;
  navigation: NonNullable<ReturnType<typeof useDocumentNavigation>["snapshot"]>;
  propertyPanel: PropertySidePanel;
  typefaceSources: readonly TypefaceSource[];
  run: (action: () => void) => void;
  onBack: () => void;
  onClose: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = (props) => {
  const { engine, navigation, propertyPanel, typefaceSources, run, onBack, onClose } = props;
  const { activePageId, selectedPageId, layers, pages } = navigation;
  const selected = layers.filter(({ selected }) => selected);
  const layer = selected.length === 1 ? selected[0] : undefined;
  const page =
    selected.length === 0
      ? pages.find(({ id }) => id === (selectedPageId ?? activePageId))
      : undefined;

  return (
    <SidePanel
      title={en.inspector}
      heading={
        layer ? (
          <InspectorHeader
            key={layer.id}
            kind="layer"
            label={layer.label}
            onRename={(name) => run(() => engine.block.setName(layer.id, name))}
          />
        ) : page ? (
          <InspectorHeader
            key={page.id}
            kind="page"
            label={page.name}
            onRename={(name) => run(() => engine.scene.setPageProperties(page.id, { name }))}
          />
        ) : undefined
      }
      onClose={onClose}
    >
      <section aria-label={en.inspector} className="flex flex-col gap-3 p-3">
        {layer ? (
          propertyPanel ? (
            <PropertySidePanelView
              key={`${layer.id}-${propertyPanel}`}
              engine={engine}
              blockId={layer.id}
              panel={propertyPanel}
              typefaceSources={typefaceSources}
              run={run}
              onBack={onBack}
            />
          ) : (
            <LayerInspector key={layer.id} engine={engine} layer={layer} run={run} />
          )
        ) : page ? (
          <PageSettingsPanel engine={engine} pageId={page.id} run={run} />
        ) : (
          <p className="text-muted-foreground text-sm">{en.inspectorSelectLayer}</p>
        )}
      </section>
    </SidePanel>
  );
};
