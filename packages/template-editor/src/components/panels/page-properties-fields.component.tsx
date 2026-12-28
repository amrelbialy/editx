import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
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
import { useState } from "react";
import { en } from "../../i18n/en";

type Unit = "px" | "in" | "cm" | "mm";

const units: Record<Unit, number> = { px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 };
const presets = [
  { id: "square", label: "Square (1080 × 1080)", width: 1080, height: 1080 },
  { id: "story", label: "Story (1080 × 1920)", width: 1080, height: 1920 },
  { id: "presentation", label: "Presentation (1920 × 1080)", width: 1920, height: 1080 },
  { id: "a4", label: "A4 (210 × 297 mm)", width: 210 * units.mm, height: 297 * units.mm },
] as const;

interface PagePropertiesFieldsProps {
  engine: EditxEngine;
  pageId: number;
  run: (action: () => void) => void;
}

function display(value: number, unit: Unit): number {
  return Number((value / units[unit]).toFixed(unit === "px" ? 0 : 2));
}

export const PagePropertiesFields: React.FC<PagePropertiesFieldsProps> = (props) => {
  const { engine, pageId, run } = props;
  const [unit, setUnit] = useState<Unit>("px");
  const page = engine.scene.getPageProperties(pageId);

  const resize = (width: number, height: number) =>
    run(() => engine.scene.resizePage(pageId, width, height));
  const dimension = (label: string, value: number, other: number, width: boolean) => (
    <div className="flex items-center gap-1.5 text-sm">
      <span className="w-12 text-muted-foreground">{label}</span>
      <Input
        aria-label={label}
        key={`${pageId}-${unit}-${label}-${value}`}
        type="number"
        className="w-24"
        min={0.01}
        step="any"
        defaultValue={display(value, unit)}
        onBlur={(event) => {
          const entered = event.currentTarget.valueAsNumber;
          if (entered === display(value, unit)) return;
          const next = entered * units[unit];
          if (Number.isFinite(next) && next > 0) resize(width ? next : other, width ? other : next);
        }}
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">{dimension(en.width, page.width, page.height, true)}</div>
        <Select value={unit} onValueChange={(value) => setUnit(value as Unit)}>
          <SelectTrigger aria-label={en.unit} className="w-20">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(units) as Unit[]).map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {dimension(en.height, page.height, page.width, false)}
      <div className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-sm">{en.resizePreset}</span>
        {presets.map((preset) => (
          <Button
            key={preset.id}
            variant="outline"
            className="justify-start"
            onClick={() => resize(preset.width, preset.height)}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 text-sm">
        {en.pageBackground}
        <ColorSwatch
          aria-label={en.pageBackground}
          value={colorToHex(page.backgroundColor)}
          onChange={(event) =>
            run(() =>
              engine.scene.setPageProperties(pageId, {
                backgroundColor: hexToColor(event.currentTarget.value),
              }),
            )
          }
        />
      </div>
    </div>
  );
};
