import type { EditxEngine, FontFaceReference } from "@editx/engine";
import { IconButton, Input, Section, SegmentedControl } from "@editx/ui";
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Minus, Plus } from "lucide-react";
import type React from "react";
import { useMemo } from "react";
import { en } from "../../../i18n/en";
import { DEFAULT_FONT_FAMILIES, useConfig } from "../../../properties/config-context";
import { isBoldFontWeight } from "../../../utils/apply-text-font-toggle";
import { TypefaceSelect } from "../../properties-bar/typeface-select.component";
import { useBlockPropertiesState } from "../../properties-bar/use-block-properties-state";
import { useBlockTextFormat } from "../../properties-bar/use-block-text-format";

interface CharacterSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
}

const alignOptions = [
  { value: "left", ariaLabel: en.alignLeft, label: <AlignLeft className="h-4 w-4" /> },
  { value: "center", ariaLabel: en.alignCenter, label: <AlignCenter className="h-4 w-4" /> },
  { value: "right", ariaLabel: en.alignRight, label: <AlignRight className="h-4 w-4" /> },
];

/** Typeface, weight, size, and alignment for the selected text layer. */
export const CharacterSection: React.FC<CharacterSectionProps> = (props) => {
  const { engine, blockId, styleEditable } = props;

  const config = useConfig();
  const { textState, refresh, getStyleRange, textSelectionRange } = useBlockPropertiesState({
    engine,
    blockId,
    isText: true,
    isImage: false,
    isGraphic: false,
  });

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

  const format = useBlockTextFormat({
    engine,
    blockId,
    getStyleRange,
    refresh,
    textSelectionRange,
    fontFaces,
    typefaceDefinitions,
  });

  if (!textState) return null;
  const bold = isBoldFontWeight(textState.fontWeight);
  const italic = textState.fontStyle === "italic";
  const size = Math.round(textState.fontSize);
  const toggleClass = (active: boolean) =>
    active ? "bg-primary/20 text-primary" : "text-muted-foreground";

  return (
    <Section label={en.character} separator>
      <fieldset disabled={!styleEditable} className="flex min-w-0 flex-col gap-2" data-text-toolbar>
        <TypefaceSelect
          engine={engine}
          fontFamilies={config.text?.fonts ?? DEFAULT_FONT_FAMILIES}
          fontFaces={fontFaces}
          definitions={typefaceDefinitions}
          fontFamily={textState.fontFamily}
          fontFace={textState.fontFace}
          className="w-full"
          onFontFamily={format.handleFontFamily}
          onFontFace={format.handleFontFace}
        />
        <div className="flex items-center gap-1">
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
          <div className="ml-auto flex items-center gap-1">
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
              fieldClassName="w-14 text-center"
              onChange={format.handleFontSize}
            />
            <IconButton
              label={en.increaseFontSize}
              icon={<Plus className="h-4 w-4" />}
              className="text-muted-foreground"
              onClick={() => format.handleFontSizePreset(Math.min(500, size + 1))}
            />
          </div>
        </div>
        <SegmentedControl
          ariaLabel={en.horizontalAlignment}
          value={textState.textAlign}
          onValueChange={format.handleTextAlign}
          options={alignOptions}
        />
      </fieldset>
    </Section>
  );
};
