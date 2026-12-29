import type { EditxEngine, FontFaceReference } from "@editx/engine";
import { cn } from "@editx/ui";
import type React from "react";
import { useCallback, useMemo } from "react";
import { DEFAULT_FONT_FAMILIES, useConfig } from "../../properties/config-context";
import type { PropertySidePanel } from "../../properties/property-store";
import { usePropertyStore } from "../../properties/property-store";
import { textGradientToCss } from "../../utils/text-gradient-css";
import { BlockPropertyButtons } from "./block-property-buttons.component";
import { GroupControls } from "./group-controls.component";
import { TextFormatToolbar } from "./text-format-toolbar.component";
import { useBlockPropertiesState } from "./use-block-properties-state";
import { useBlockTextFormat } from "./use-block-text-format";

interface BlockPropertiesBarProps {
  engine: EditxEngine;
  blockId: number;
  blockType: "text" | "graphic" | "image" | "group";
  onCropImageFill?: (blockId: number) => void;
}

export const BlockPropertiesBar: React.FC<BlockPropertiesBarProps> = (props) => {
  const { engine, blockId, blockType, onCropImageFill } = props;

  const propertySidePanel = usePropertyStore((s) => s.propertySidePanel);
  const setPropertySidePanel = usePropertyStore((s) => s.setPropertySidePanel);

  const isText = blockType === "text";
  const isImage = blockType === "image";
  const isGraphic = blockType === "graphic";
  const config = useConfig();
  const fontFamilies = config.text?.fonts ?? DEFAULT_FONT_FAMILIES;
  // Template typeface sources register into the engine; list them once per selected block.
  // biome-ignore lint/correctness/useExhaustiveDependencies: blockId refreshes the registry snapshot.
  const typefaceDefinitions = useMemo(() => engine.typeface.list(), [engine, blockId]);
  const fontFaces = useMemo<FontFaceReference[]>(
    () =>
      typefaceDefinitions.flatMap((definition) =>
        definition.faces.map((face) => ({
          sourceId: definition.sourceId,
          typefaceId: definition.id,
          faceId: face.id,
        })),
      ),
    [typefaceDefinitions],
  );

  const {
    textState,
    fillColor,
    opacity,
    hasImageFill,
    refresh,
    getStyleRange,
    handleOpacityChange,
    textSelectionRange,
  } = useBlockPropertiesState({ engine, blockId, isText, isImage, isGraphic });

  const textFormat = useBlockTextFormat({
    engine,
    blockId,
    getStyleRange,
    refresh,
    textSelectionRange,
    fontFaces,
    typefaceDefinitions,
  });

  const togglePanel = useCallback(
    (panel: PropertySidePanel) => {
      setPropertySidePanel(propertySidePanel === panel ? null : panel);
    },
    [propertySidePanel, setPropertySidePanel],
  );

  const textSwatch = textState?.fillGradient
    ? textGradientToCss(textState.fillGradient)
    : (textState?.fill ?? "#000000");
  const colorSwatch = isText ? textSwatch : fillColor;

  if (blockType === "group") {
    return (
      <div className={toolbarClassName} data-group-toolbar>
        <GroupControls engine={engine} blockId={blockId} />
      </div>
    );
  }

  return (
    <div className={toolbarClassName} data-text-toolbar>
      {isText && textState && (
        <TextFormatToolbar
          engine={engine}
          textState={textState}
          fontFamilies={fontFamilies}
          fontFaces={fontFaces}
          typefaceDefinitions={typefaceDefinitions}
          propertySidePanel={propertySidePanel}
          onTogglePanel={togglePanel}
          onFontFamily={textFormat.handleFontFamily}
          onFontFace={textFormat.handleFontFace}
          onBoldToggle={textFormat.handleBoldToggle}
          onItalicToggle={textFormat.handleItalicToggle}
          onFontSize={textFormat.handleFontSize}
          onFontSizePreset={textFormat.handleFontSizePreset}
          onTextAlign={textFormat.handleTextAlign}
          onUnderlineToggle={textFormat.handleUnderlineToggle}
          onStrikethroughToggle={textFormat.handleStrikethroughToggle}
          onClearFormatting={textFormat.handleClearFormatting}
        />
      )}

      <BlockPropertyButtons
        engine={engine}
        blockId={blockId}
        isText={isText}
        isImage={isImage}
        hasImageFill={hasImageFill}
        colorSwatch={colorSwatch}
        opacity={opacity}
        propertySidePanel={propertySidePanel}
        onTogglePanel={togglePanel}
        onOpacityChange={handleOpacityChange}
        onCropImageFill={
          onCropImageFill && engine.editor.getCropEditTarget(blockId) === "shape-image"
            ? () => onCropImageFill?.(blockId)
            : undefined
        }
      />

      <GroupControls engine={engine} blockId={blockId} />
    </div>
  );
};

const toolbarClassName = cn("flex items-center gap-1 [&>*]:shrink-0");
