import type { EditxEngine } from "@editx/engine";
import { Button, IconButton, Separator } from "@editx/ui";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import { useTranslation } from "../../../properties/i18n-context";
import { GroupControls } from "../../properties-bar/group-controls.component";
import { BindingSection } from "./binding-section.component";
import { CharacterSection } from "./character-section.component";
import { FillSection } from "./fill-section.component";
import { ImageSection } from "./image-section.component";
import { InspectorSection } from "./inspector-section.component";
import { LayerSection } from "./layer-section.component";
import { PropertyLink } from "./property-link.component";
import { ShadowSection } from "./shadow-section.component";
import { ShapeSection } from "./shape-section.component";
import { StrokeSection } from "./stroke-section.component";
import { TemplateConstraints } from "./template-constraints.component";

interface LayerInspectorProps {
  engine: EditxEngine;
  layer: LayerRow;
  run: (action: () => void) => void;
}

export const LayerInspector: React.FC<LayerInspectorProps> = (props) => {
  const { engine, layer, run } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const templateSettingsRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const { t } = useTranslation();
  const effective = engine.block.getEffectiveCapabilities(layer.id);
  const blockType = engine.block.getType(layer.id);
  const style = { engine, blockId: layer.id, styleEditable: effective.styleEditable, run };

  const [templateOpen, setTemplateOpen] = useState(false);

  useEffect(() => {
    if (templateOpen) headingRef.current?.focus();
    else if (restoreFocus.current) templateSettingsRef.current?.focus();
    restoreFocus.current = templateOpen;
  }, [templateOpen]);

  if (templateOpen) {
    return (
      <>
        <div className="flex items-center gap-1.5">
          <IconButton
            label={en.back}
            icon={<ArrowLeft className="h-4 w-4" />}
            className="h-7 w-7"
            onClick={() => setTemplateOpen(false)}
          />
          <h3 ref={headingRef} tabIndex={-1} className="font-medium text-sm">
            {en.templateSettings}
          </h3>
        </div>
        <BindingSection engine={engine} blockId={layer.id} blockType={blockType} run={run} />
        <TemplateConstraints engine={engine} layer={layer} run={run} />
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
      {blockType === "group" && <GroupControls engine={engine} blockId={layer.id} />}
      {blockType === "text" && <CharacterSection {...style} />}
      {blockType === "graphic" && engine.block.supportsShape(layer.id) && (
        <ShapeSection {...style} />
      )}
      {engine.block.supportsFill(layer.id) && (
        <FillSection {...style} contentReplaceable={effective.contentReplaceable} />
      )}
      {(blockType === "image" ||
        (blockType === "graphic" && engine.block.getFillImage(layer.id)?.src)) && (
        <ImageSection
          engine={engine}
          blockId={layer.id}
          isImage={blockType === "image"}
          run={run}
        />
      )}
      {blockType === "text" ? (
        <InspectorSection label={t("inspector.textEffects")} separator>
          <PropertyLink panel="color" label={t("block.color")} />
          <PropertyLink panel="background" label={t("block.background")} />
          <PropertyLink panel="stroke" label={en.stroke} />
          <PropertyLink panel="shadow" label={en.shadow} />
          <PropertyLink panel="text-advanced" label={t("panel.advanced")} />
        </InspectorSection>
      ) : (
        <>
          {engine.block.supportsStroke(layer.id) && <StrokeSection {...style} />}
          {engine.block.supportsShadow(layer.id) && <ShadowSection {...style} />}
        </>
      )}
      <Separator />
      <Button
        ref={templateSettingsRef}
        variant="outline"
        className="w-full justify-between px-2"
        onClick={() => setTemplateOpen(true)}
      >
        {en.templateSettings}
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
      </Button>
    </>
  );
};
