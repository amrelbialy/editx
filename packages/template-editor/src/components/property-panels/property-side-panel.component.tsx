import type { EditxEngine } from "@editx/engine";
import { IconButton } from "@editx/ui";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import type React from "react";
import { useEffect, useRef } from "react";
import { useBlockActions } from "../../hooks/use-block-actions";
import { useBlockEffects } from "../../hooks/use-block-effects";
import { en } from "../../i18n/en";
import { useTranslation } from "../../properties/i18n-context";
import type { PropertySidePanel } from "../../properties/property-store";
import { usePropertyStore } from "../../properties/property-store";
import type { TranslationKey } from "../../properties/translations/en";
import type { TypefaceSource } from "../../template-editor.types";
import { processImageFile } from "../../utils/process-image-file";
import { isImageSourceDrivenByVariable } from "../../utils/variable-binding-state";
import { TransformFields } from "../panels/inspector/transform-fields.component";
import { TypefacesPanel } from "../panels/typefaces-panel.component";
import { BlockInspector } from "./block-inspector";
import { CropPropertyPanel } from "./crop-property-panel";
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
  crop: "tools.crop",
  "text-advanced": "panel.advanced",
  typefaces: "panel.typefaces",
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
  typefaceSources: readonly TypefaceSource[];
  run: (action: () => void) => void;
  onBack: () => void;
}

/** Shared detail view reached from either the contextual bar or the inspector overview. */
export const PropertySidePanelView: React.FC<PropertySidePanelViewProps> = (props) => {
  const { engine, blockId, panel, run, onBack } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const engineRef = useRef<EditxEngine | null>(engine);
  engineRef.current = engine;

  const { t } = useTranslation();
  const editingText = usePropertyStore((state) => state.editingTextBlockId === blockId);
  const blockType = engine.block.getType(blockId) ?? null;
  const { styleEditable, contentReplaceable, movable, resizable, rotatable } =
    engine.block.getEffectiveCapabilities(blockId);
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

  const title = panel === "position" ? en.positionAndSize : t(titleKeys[panel]);

  useEffect(() => {
    if (!editingText && panel !== "typefaces") headingRef.current?.focus();
  }, [editingText, panel]);

  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3" data-text-toolbar>
      <div className="flex items-center gap-1.5">
        <IconButton label={en.back} icon={<ArrowLeft className="h-4 w-4" />} onClick={onBack} />
        <h3 ref={headingRef} tabIndex={-1} className="flex-1 font-medium text-sm">
          {title}
        </h3>
        {styleEditable && visibility && visibilityLabel && (
          <IconButton
            label={visibilityLabel}
            icon={visibility.enabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            aria-pressed={visibility.enabled}
            onClick={() => run(visibility.onToggle)}
          />
        )}
      </div>
      {panel === "position" && (
        <TransformFields
          engine={engine}
          blockId={blockId}
          movable={movable}
          resizable={resizable}
          rotatable={rotatable}
          run={run}
        />
      )}
      <fieldset
        disabled={panel === "position" ? !movable : !styleEditable}
        className="m-0 min-w-0 border-0 p-0 disabled:opacity-60"
      >
        {panel === "crop" ? (
          <CropPropertyPanel engine={engine} run={run} onBack={onBack} />
        ) : panel === "typefaces" && blockType === "text" ? (
          <TypefacesPanel
            engine={engine}
            blockId={blockId}
            sources={props.typefaceSources}
            run={run}
          />
        ) : (
          <BlockInspector
            panel={panel}
            engine={engine}
            blockId={blockId}
            blockType={blockType}
            blockEffects={blockEffects}
            blockActions={blockActions}
            propertyEnabled={visibility?.enabled}
            onReplaceImage={
              !contentReplaceable || isImageSourceDrivenByVariable(engine, blockId, "imageSource")
                ? undefined
                : async (file) => {
                    const { src } = await processImageFile(file, {});
                    run(() => engine.block.setImageSource(blockId, { type: "url", url: src }));
                  }
            }
          />
        )}
      </fieldset>
    </section>
  );
};
