import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { useRef } from "react";
import { useBlockActions } from "../../hooks/use-block-actions";
import { useBlockEffects } from "../../hooks/use-block-effects";
import { useTranslation } from "../../properties/i18n-context";
import type { PropertySidePanel } from "../../properties/property-store";
import type { TranslationKey } from "../../properties/translations/en";
import { processImageFile } from "../../utils/process-image-file";
import { SidePanel } from "../shell/side-panel.component";
import { BlockInspector } from "./block-inspector";
import { usePropertyPanelVisibility } from "./use-property-panel-visibility";

const titleKeys: Record<Exclude<PropertySidePanel, null>, TranslationKey> = {
  shape: "panel.shapes",
  color: "panel.color",
  fill: "fill.kind",
  background: "panel.background",
  shadow: "panel.shadow",
  position: "panel.position",
  stroke: "panel.stroke",
  adjust: "panel.adjustments",
  filter: "panel.filters",
  imageFill: "panel.imageFill",
  "text-advanced": "panel.advanced",
};

const visibilityKeys: Partial<Record<Exclude<PropertySidePanel, null>, string>> = {
  fill: "Fill",
  stroke: "Stroke",
  shadow: "Shadow",
};

interface PropertySidePanelViewProps {
  engine: EditxEngine;
  blockId: number;
  panel: Exclude<PropertySidePanel, null>;
  styleEditable: boolean;
  contentReplaceable: boolean;
  onClose: () => void;
}

/** Side panel for a block property opened from the contextual bar (Fill, Stroke, Shadow, …). */
export const PropertySidePanelView: React.FC<PropertySidePanelViewProps> = (props) => {
  const { engine, blockId, panel, styleEditable, contentReplaceable, onClose } = props;
  const engineRef = useRef<EditxEngine | null>(engine);
  engineRef.current = engine;

  const { t } = useTranslation();
  const blockType = engine.block.getType(blockId) ?? null;
  const blockActions = useBlockActions(engine, blockId);
  const blockEffects = useBlockEffects({
    engineRef,
    blockId: blockType === "image" || blockType === "graphic" ? blockId : null,
  });
  const visibility = usePropertyPanelVisibility({ engine, panel, blockId, blockType });

  const visibilityName = visibilityKeys[panel];
  const visibilityLabel =
    visibility && visibilityName
      ? t(`panel.${visibility.enabled ? "hide" : "show"}${visibilityName}` as TranslationKey)
      : undefined;

  const title = t(titleKeys[panel]);

  return (
    <SidePanel
      title={title}
      visibility={
        styleEditable && visibility && visibilityLabel
          ? { ...visibility, label: visibilityLabel }
          : undefined
      }
      onClose={onClose}
    >
      <fieldset
        disabled={!styleEditable}
        aria-label={title}
        className="p-3 disabled:opacity-60"
        data-text-toolbar
      >
        <BlockInspector
          panel={panel}
          engine={engine}
          blockId={blockId}
          blockType={blockType}
          blockEffects={blockEffects}
          blockActions={blockActions}
          propertyEnabled={visibility?.enabled}
          onReplaceImage={async (file) => {
            if (!contentReplaceable) return;
            const { src } = await processImageFile(file, {});
            if (blockType === "graphic") engine.block.updateFillImage(blockId, { src });
            else engine.block.setImageSource(blockId, { type: "url", url: src });
          }}
        />
      </fieldset>
    </SidePanel>
  );
};
