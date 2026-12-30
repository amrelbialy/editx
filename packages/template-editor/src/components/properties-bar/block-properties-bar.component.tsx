import type { EditxEngine } from "@editx/engine";
import { cn } from "@editx/ui";
import type React from "react";
import { useCallback } from "react";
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
}

export const BlockPropertiesBar: React.FC<BlockPropertiesBarProps> = (props) => {
  const { engine, blockId, blockType } = props;

  const propertySidePanel = usePropertyStore((s) => s.propertySidePanel);
  const setPropertySidePanel = usePropertyStore((s) => s.setPropertySidePanel);

  const isText = blockType === "text";
  const isImage = blockType === "image";
  const isGraphic = blockType === "graphic";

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
          textState={textState}
          propertySidePanel={propertySidePanel}
          onTogglePanel={togglePanel}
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
      />

      <GroupControls engine={engine} blockId={blockId} />
    </div>
  );
};

const toolbarClassName = cn("flex items-center gap-1 [&>*]:shrink-0");
