import { colorToHex, type EditxEngine } from "@editx/engine";
import {
  Button,
  ColorSwatch,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@editx/ui";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Italic, Type } from "lucide-react";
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
      <IconButton
        label={en.bold}
        icon={<Bold className="h-4 w-4" />}
        className={
          style.fontWeight === "bold"
            ? "h-8 w-8 bg-primary/20 text-primary ring-1 ring-primary/30"
            : "h-8 w-8 text-muted-foreground"
        }
        aria-pressed={style.fontWeight === "bold"}
        disabled={disabled}
        onClick={() => run(() => engine.block.toggleBoldText(blockId, 0, length))}
      />
      <IconButton
        label={en.italic}
        icon={<Italic className="h-4 w-4" />}
        className={
          style.fontStyle === "italic"
            ? "h-8 w-8 bg-primary/20 text-primary ring-1 ring-primary/30"
            : "h-8 w-8 text-muted-foreground"
        }
        aria-pressed={style.fontStyle === "italic"}
        disabled={disabled}
        onClick={() => run(() => engine.block.toggleItalicText(blockId, 0, length))}
      />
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
      {[
        ["left", en.alignLeft, AlignLeft],
        ["center", en.alignCenter, AlignCenter],
        ["right", en.alignRight, AlignRight],
        ["justify", en.alignmentName("justify"), AlignJustify],
      ].map(([align, label, Icon]) => (
        <IconButton
          key={align as string}
          label={label as string}
          icon={<Icon className="h-4 w-4" />}
          className="h-8 w-8 text-muted-foreground"
          aria-pressed={engine.block.getString(blockId, "text/align") === align}
          disabled={!styleEditable}
          onClick={() => run(() => engine.block.setTextAlign(blockId, align as string))}
        />
      ))}
      <div className="flex items-center gap-1.5 text-xs">
        <span className="hidden @6xl/editor:inline">{en.textColor}</span>
        <ColorSwatch
          aria-label={en.textColor}
          value={/^#[0-9a-f]{6}$/i.test(textColor) ? textColor : "#000000"}
          disabled={disabled}
          onChange={(event) =>
            run(() => engine.block.setTextColor(blockId, 0, length, event.currentTarget.value))
          }
        />
      </div>
      <PropertyPopover label={en.textOptions} icon={<Type className="h-4 w-4" />}>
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
          onValueChange={(value: string) => {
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
