import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { useCallback } from "react";
import { useConfig } from "../../../config/config-context";
import { DEFAULT_FONT_FAMILIES } from "../../../config/default-config";
import type { PropertySidePanel } from "../../../store/image-editor-store";
import { useImageEditorStore } from "../../../store/image-editor-store";
import { cn } from "../../../utils/cn";
import { textGradientToCss } from "../../../utils/text-gradient-css";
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

  const propertySidePanel = useImageEditorStore((s) => s.propertySidePanel);
  const setPropertySidePanel = useImageEditorStore((s) => s.setPropertySidePanel);

  const isText = blockType === "text";
  const isImage = blockType === "image";
  const isGraphic = blockType === "graphic";
  const config = useConfig();
  const fontFamilies = config.text?.fonts ?? DEFAULT_FONT_FAMILIES;
  const fontFaces = config.text?.fontFaces ?? [];
  const typefaceDefinitions = config.typefaceProvider?.definitions ?? [];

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

const toolbarClassName = cn(
  "flex items-center gap-1 h-10 px-3 [&>*]:shrink-0",
  "bg-card/95 backdrop-blur-sm border border-border rounded-2xl shadow-lg",
  "animate-in fade-in-0 slide-in-from-top-1 duration-150",
  "overflow-x-auto scrollbar-none",
);
