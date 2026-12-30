import type { EditxEngine } from "@editx/engine";
import { IconButton, Input, SegmentedControl } from "@editx/ui";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Minus,
  Plus,
  RemoveFormatting,
  Strikethrough,
  Underline,
} from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
import { useTranslation } from "../../../properties/i18n-context";
import { isBoldFontWeight } from "../../../utils/apply-text-font-toggle";
import { FontSizePresets } from "../../properties-bar/font-size-presets.component";
import { TypefacePanelButton } from "../../properties-bar/typeface-panel-button.component";
import { useBlockPropertiesState } from "../../properties-bar/use-block-properties-state";
import { useBlockTextFormat } from "../../properties-bar/use-block-text-format";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";

interface CharacterSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
}

const alignOptions = [
  { value: "left", ariaLabel: en.alignLeft, label: <AlignLeft className="h-4 w-4" /> },
  { value: "center", ariaLabel: en.alignCenter, label: <AlignCenter className="h-4 w-4" /> },
  { value: "right", ariaLabel: en.alignRight, label: <AlignRight className="h-4 w-4" /> },
].map((option) => ({ ...option, tooltip: option.ariaLabel }));

/** Typeface, weight, size, and alignment for the selected text layer. */
export const CharacterSection: React.FC<CharacterSectionProps> = (props) => {
  const { engine, blockId, styleEditable } = props;
  const { t } = useTranslation();

  const { textState, refresh, getStyleRange, textSelectionRange } = useBlockPropertiesState({
    engine,
    blockId,
    isText: true,
    isImage: false,
    isGraphic: false,
  });

  const format = useBlockTextFormat({
    engine,
    blockId,
    getStyleRange,
    refresh,
    textSelectionRange,
  });

  if (!textState) return null;
  const bold = isBoldFontWeight(textState.fontWeight);
  const italic = textState.fontStyle === "italic";
  const underline = textState.textDecoration.includes("underline");
  const strike = textState.textDecoration.includes("line-through");
  const size = Math.round(textState.fontSize);
  const toggleClass = (active: boolean) =>
    active ? "bg-primary/20 text-primary" : "text-muted-foreground";

  return (
    <InspectorSection label={en.character} separator>
      <fieldset
        disabled={!styleEditable}
        className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
        data-text-toolbar
      >
        <InspectorRow label={en.fontFamily}>
          <TypefacePanelButton family={textState.fontFamily} className="w-full max-w-none" />
        </InspectorRow>
        <InspectorRow label={t("inspector.textDecoration")}>
          <div className="flex items-center gap-1">
            <IconButton
              label={t("block.underline")}
              icon={<Underline className="h-4 w-4" />}
              aria-pressed={underline}
              className={toggleClass(underline)}
              onClick={format.handleUnderlineToggle}
            />
            <IconButton
              label={t("block.strikethrough")}
              icon={<Strikethrough className="h-4 w-4" />}
              aria-pressed={strike}
              className={toggleClass(strike)}
              onClick={format.handleStrikethroughToggle}
            />
            <IconButton
              label={t("block.clearFormatting")}
              icon={<RemoveFormatting className="h-4 w-4" />}
              onClick={format.handleClearFormatting}
            />
          </div>
        </InspectorRow>
        <InspectorRow label={en.fontWeight}>
          <div className="flex items-center gap-2">
            <IconButton
              label={en.bold}
              aria-pressed={bold}
              className={toggleClass(bold)}
              onClick={format.handleBoldToggle}
              icon={<Bold className="h-4 w-4" />}
            />
            <IconButton
              label={en.italic}
              aria-pressed={italic}
              className={toggleClass(italic)}
              onClick={format.handleItalicToggle}
              icon={<Italic className="h-4 w-4" />}
            />
          </div>
        </InspectorRow>
        <InspectorRow label={en.fontSize}>
          <div className="flex items-center gap-1.5">
            <IconButton
              label={en.decreaseFontSize}
              icon={<Minus className="h-4 w-4" />}
              className="text-muted-foreground"
              onClick={() => format.handleFontSizePreset(Math.max(1, size - 1))}
            />
            <Input
              type="number"
              aria-label={en.fontSize}
              min={1}
              max={500}
              value={size}
              className="min-w-0 flex-1"
              fieldClassName="text-center"
              onChange={format.handleFontSize}
            />
            <IconButton
              label={en.increaseFontSize}
              icon={<Plus className="h-4 w-4" />}
              className="text-muted-foreground"
              onClick={() => format.handleFontSizePreset(Math.min(500, size + 1))}
            />
            <FontSizePresets value={size} onSelect={format.handleFontSizePreset} />
          </div>
        </InspectorRow>
        <InspectorRow label={en.horizontalAlignment}>
          <SegmentedControl
            ariaLabel={en.horizontalAlignment}
            value={textState.textAlign}
            onValueChange={format.handleTextAlign}
            options={alignOptions}
          />
        </InspectorRow>
      </fieldset>
    </InspectorSection>
  );
};
