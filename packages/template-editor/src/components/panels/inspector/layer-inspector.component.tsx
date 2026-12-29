import type { EditxEngine } from "@editx/engine";
import { Button, IconButton, Separator } from "@editx/ui";
import { ArrowLeft, ChevronRight, Move } from "lucide-react";
import type React from "react";
import { useState } from "react";
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import { BindingSection } from "./binding-section.component";
import { CharacterSection } from "./character-section.component";
import { FillSection } from "./fill-section.component";
import { LayerSection } from "./layer-section.component";
import { ShadowSection } from "./shadow-section.component";
import { ShapeSection } from "./shape-section.component";
import { StrokeSection } from "./stroke-section.component";
import { TemplateConstraints } from "./template-constraints.component";
import { TransformFields } from "./transform-fields.component";

interface LayerInspectorProps {
  engine: EditxEngine;
  layer: LayerRow;
  run: (action: () => void) => void;
}

/** Inspector content for one selected layer, with a Position & Size sub-view. */
export const LayerInspector: React.FC<LayerInspectorProps> = (props) => {
  const { engine, layer, run } = props;
  const effective = engine.block.getEffectiveCapabilities(layer.id);
  const blockType = engine.block.getType(layer.id);
  const style = { engine, blockId: layer.id, styleEditable: effective.styleEditable, run };

  const [view, setView] = useState<"overview" | "transform">("overview");

  if (view === "transform") {
    return (
      <>
        <div className="flex items-center gap-1.5">
          <IconButton
            label={en.back}
            icon={<ArrowLeft className="h-4 w-4" />}
            className="h-7 w-7"
            onClick={() => setView("overview")}
          />
          <h3 className="font-medium text-sm">{en.positionAndSize}</h3>
        </div>
        <TransformFields
          engine={engine}
          blockId={layer.id}
          movable={effective.movable}
          resizable={effective.resizable}
          rotatable={effective.rotatable}
          run={run}
        />
      </>
    );
  }
  return (
    <>
      <LayerSection
        engine={engine}
        blockId={layer.id}
        blockType={blockType}
        movable={effective.movable}
        rotatable={effective.rotatable}
        styleEditable={effective.styleEditable}
        run={run}
      />
      <Separator className="my-1" />
      <Button
        variant="ghost"
        className="h-8 w-full justify-start gap-2 px-2 font-normal"
        onClick={() => setView("transform")}
      >
        <Move className="h-4 w-4 text-muted-foreground" />
        <span className="flex-1 text-start">{en.positionAndSize}</span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Button>
      {blockType === "text" && <CharacterSection {...style} />}
      {blockType === "graphic" && engine.block.supportsShape(layer.id) && (
        <ShapeSection {...style} />
      )}
      {engine.block.supportsFill(layer.id) && (
        <FillSection {...style} contentReplaceable={effective.contentReplaceable} />
      )}
      {engine.block.supportsStroke(layer.id) && <StrokeSection {...style} />}
      {engine.block.supportsShadow(layer.id) && <ShadowSection {...style} />}
      <BindingSection engine={engine} blockId={layer.id} blockType={blockType} run={run} />
      <TemplateConstraints engine={engine} layer={layer} run={run} />
    </>
  );
};
