import { colorToHex, type EditxEngine } from "@editx/engine";
import {
  Button,
  ColorSwatch,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { PropertyPopover } from "./property-popover.component";

const textTransforms = ["none", "uppercase", "lowercase", "capitalize"] as const;
function isTextTransform(value: string): value is (typeof textTransforms)[number] {
  return textTransforms.includes(value as (typeof textTransforms)[number]);
}

interface TextFormatControlsProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const TextFormatControls: React.FC<TextFormatControlsProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const runs = engine.block.getTextRuns(blockId);
  const style = runs[0]?.style ?? {};
  const length = runs.reduce((size, run) => size + run.text.length, 0);
  const disabled = !styleEditable || length === 0;
  const textColor = typeof style.fill === "string" ? style.fill : "#000000";

  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        size="sm"
        variant={style.fontWeight === "bold" ? "default" : "outline"}
        aria-label={en.bold}
        aria-pressed={style.fontWeight === "bold"}
        disabled={disabled}
        onClick={() => run(() => engine.block.toggleBoldText(blockId, 0, length))}
      >
        B
      </Button>
      <Button
        size="sm"
        variant={style.fontStyle === "italic" ? "default" : "outline"}
        aria-label={en.italic}
        aria-pressed={style.fontStyle === "italic"}
        disabled={disabled}
        onClick={() => run(() => engine.block.toggleItalicText(blockId, 0, length))}
      >
        I
      </Button>
      <Input
        type="number"
        aria-label={en.fontSize}
        className="w-20"
        min={1}
        max={512}
        defaultValue={style.fontSize ?? 24}
        disabled={disabled}
        key={`${blockId}-size-${style.fontSize ?? 24}`}
        onBlur={(event) => {
          const value = Number(event.currentTarget.value);
          if (Number.isFinite(value) && value > 0) {
            run(() => engine.block.setTextFontSize(blockId, 0, length, value));
          }
        }}
      />
      <Select
        value={engine.block.getString(blockId, "text/align") || "left"}
        disabled={!styleEditable}
        onValueChange={(align) => run(() => engine.block.setTextAlign(blockId, align))}
      >
        <SelectTrigger className="h-8 w-28" aria-label={en.alignment}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {["left", "center", "right", "justify"].map((align) => (
            <SelectItem key={align} value={align}>
              {en.alignmentName(align)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-1.5 text-xs">
        {en.textColor}
        <ColorSwatch
          aria-label={en.textColor}
          value={/^#[0-9a-f]{6}$/i.test(textColor) ? textColor : "#000000"}
          disabled={disabled}
          onChange={(event) =>
            run(() => engine.block.setTextColor(blockId, 0, length, event.currentTarget.value))
          }
        />
      </div>
      <PropertyPopover label={en.textOptions}>
        <Input
          type="text"
          aria-label={en.fontFamily}
          className="w-32"
          defaultValue={style.fontFamily ?? "Arial"}
          disabled={disabled}
          key={`${blockId}-family-${style.fontFamily ?? "Arial"}`}
          onBlur={(event) => {
            const family = event.currentTarget.value.trim();
            if (family) run(() => engine.block.setTextFontFamily(blockId, 0, length, family));
          }}
        />
        <Select
          value={style.textTransform ?? "none"}
          disabled={disabled}
          onValueChange={(value) => {
            if (isTextTransform(value))
              run(() => engine.block.setTextTransform(blockId, 0, length, value));
          }}
        >
          <SelectTrigger className="h-8 w-32" aria-label={en.textCase}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {textTransforms.map((value) => (
              <SelectItem key={value} value={value}>
                {value === "none" ? en.textCase : en.alignmentName(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="number"
          aria-label={en.letterSpacing}
          className="w-20"
          defaultValue={style.letterSpacing ?? 0}
          disabled={disabled}
          key={`${blockId}-spacing-${style.letterSpacing ?? 0}`}
          onBlur={(event) => {
            const value = Number(event.currentTarget.value);
            if (Number.isFinite(value)) {
              run(() => engine.block.setTextStyle(blockId, 0, length, { letterSpacing: value }));
            }
          }}
        />
        <Button
          size="sm"
          variant={engine.block.isTextBackgroundEnabled(blockId) ? "default" : "outline"}
          aria-pressed={engine.block.isTextBackgroundEnabled(blockId)}
          disabled={disabled}
          onClick={() =>
            run(() =>
              engine.block.setTextBackgroundEnabled(
                blockId,
                !engine.block.isTextBackgroundEnabled(blockId),
              ),
            )
          }
        >
          {en.textBackground}
        </Button>
        <ColorSwatch
          aria-label={en.textBackground}
          value={colorToHex(engine.block.getTextBackground(blockId).color)}
          disabled={disabled}
          onChange={(event) => {
            run(() => {
              engine.block.setTextBackgroundEnabled(blockId, true);
              engine.block.setTextBackgroundColor(blockId, 0, length, event.currentTarget.value);
            });
          }}
        />
      </PropertyPopover>
    </div>
  );
};
