import type { EditxEngine } from "@editx/engine";
import { Section } from "@editx/ui";
import { Group, Image, Shapes, Type } from "lucide-react";
import type React from "react";
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import { PagePropertiesFields } from "../page-properties-fields.component";
import { BindingSection } from "./binding-section.component";
import { FillSection } from "./fill-section.component";
import { LayerControls } from "./layer-controls.component";
import { OpacitySection } from "./opacity-section.component";
import { ShadowSection } from "./shadow-section.component";
import { ShapeSection } from "./shape-section.component";
import { StrokeSection } from "./stroke-section.component";
import { TemplateConstraints } from "./template-constraints.component";
import { TransformFields } from "./transform-fields.component";

interface InspectorPanelProps {
  engine: EditxEngine;
  activePageId: number | null;
  layers: readonly LayerRow[];
  run: (action: () => void) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = (props) => {
  const { engine, activePageId, layers, run } = props;
  const selected = layers.filter(({ selected }) => selected);
  const layer = selected.length === 1 ? selected[0] : undefined;
  const effective = layer ? engine.block.getEffectiveCapabilities(layer.id) : undefined;
  const blockType = layer ? engine.block.getType(layer.id) : undefined;
  const TypeIcon =
    blockType === "text"
      ? Type
      : blockType === "image"
        ? Image
        : blockType === "group"
          ? Group
          : Shapes;

  return (
    <section aria-label={en.inspector} className="flex flex-col gap-3 p-3">
      {layer && effective ? (
        <>
          <div className="flex items-center gap-2">
            <TypeIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="truncate font-medium text-sm">{layer.label}</p>
          </div>
          <LayerControls
            engine={engine}
            blockId={layer.id}
            blockType={blockType}
            movable={effective.movable}
            styleEditable={effective.styleEditable}
            run={run}
          />
          <Section label={en.transform}>
            <TransformFields
              engine={engine}
              blockId={layer.id}
              movable={effective.movable}
              resizable={effective.resizable}
              rotatable={effective.rotatable}
              run={run}
            />
          </Section>
          {blockType === "graphic" && engine.block.supportsShape(layer.id) && (
            <ShapeSection
              engine={engine}
              blockId={layer.id}
              styleEditable={effective.styleEditable}
              run={run}
            />
          )}
          {engine.block.supportsFill(layer.id) && (
            <FillSection
              engine={engine}
              blockId={layer.id}
              styleEditable={effective.styleEditable}
              contentReplaceable={effective.contentReplaceable}
              run={run}
            />
          )}
          {engine.block.supportsStroke(layer.id) && (
            <StrokeSection
              engine={engine}
              blockId={layer.id}
              styleEditable={effective.styleEditable}
              run={run}
            />
          )}
          {engine.block.supportsShadow(layer.id) && (
            <ShadowSection
              engine={engine}
              blockId={layer.id}
              styleEditable={effective.styleEditable}
              run={run}
            />
          )}
          <OpacitySection
            engine={engine}
            blockId={layer.id}
            styleEditable={effective.styleEditable}
            run={run}
          />
          <BindingSection engine={engine} blockId={layer.id} blockType={blockType} run={run} />
          <TemplateConstraints engine={engine} layer={layer} run={run} />
        </>
      ) : selected.length === 0 && activePageId !== null ? (
        <Section label={en.pageProperties}>
          <PagePropertiesFields engine={engine} pageId={activePageId} run={run} />
        </Section>
      ) : (
        <p className="text-muted-foreground text-sm">{en.inspectorSelectLayer}</p>
      )}
    </section>
  );
};
