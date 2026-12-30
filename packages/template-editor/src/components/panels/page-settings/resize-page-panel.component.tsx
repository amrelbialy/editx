import type { EditxEngine } from "@editx/engine";
import { Button, cn, IconButton, Input, ResizePresets } from "@editx/ui";
import { ArrowLeft, Link, Unlink } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { useConfig } from "../../../properties/config-context";
import { useTranslation } from "../../../properties/i18n-context";
import { InspectorSection } from "../inspector/inspector-section.component";
import { type PageUnit, toPixels, toUnit } from "./page-units";
import { UnitSelect } from "./unit-select.component";

interface ResizePagePanelProps {
  engine: EditxEngine;
  pageId: number;
  unit: PageUnit;
  run: (action: () => void) => void;
  onUnitChange: (unit: PageUnit) => void;
  onBack: () => void;
}

/** Sub-panel for exact page dimensions and platform size presets. */
export const ResizePagePanel: React.FC<ResizePagePanelProps> = (props) => {
  const { engine, pageId, unit, run, onUnitChange, onBack } = props;
  const page = engine.scene.getPageProperties(pageId);
  const currentWidth = toUnit(page.width, unit);
  const currentHeight = toUnit(page.height, unit);

  const config = useConfig();
  const { t } = useTranslation();

  const [widthText, setWidthText] = useState(String(currentWidth));
  const [heightText, setHeightText] = useState(String(currentHeight));
  const [locked, setLocked] = useState(true);

  const width = Number(widthText);
  const height = Number(heightText);
  const ratio = currentWidth / currentHeight;
  const valid =
    widthText !== "" &&
    heightText !== "" &&
    width > 0 &&
    height > 0 &&
    Number.isFinite(width + height);
  const changed = width !== currentWidth || height !== currentHeight;
  const activePreset =
    config.page.resizePresets
      .flatMap((group) => group.presets)
      .find((preset) => preset.width === page.width && preset.height === page.height) ?? null;
  const round = (value: number) => Number(value.toFixed(unit === "px" ? 0 : 2));

  const apply = () =>
    run(() => engine.scene.resizePage(pageId, toPixels(width, unit), toPixels(height, unit)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1.5">
        <IconButton
          label={en.back}
          icon={<ArrowLeft className="h-4 w-4" />}
          className="h-7 w-7"
          onClick={onBack}
        />
        <h3 className="font-medium text-sm">{en.resizePage}</h3>
      </div>
      <div className="flex items-stretch gap-1.5">
        <div className="flex flex-1 flex-col gap-2">
          <Input
            type="number"
            label={en.width}
            aria-label={en.width}
            labelClassName="w-12"
            suffix={unit}
            min={0.01}
            step="any"
            value={widthText}
            onChange={(event) => {
              const next = event.currentTarget.valueAsNumber;
              setWidthText(event.currentTarget.value);
              if (locked && next > 0) setHeightText(String(round(next / ratio)));
            }}
          />
          <Input
            type="number"
            label={en.height}
            aria-label={en.height}
            labelClassName="w-12"
            suffix={unit}
            min={0.01}
            step="any"
            value={heightText}
            onChange={(event) => {
              const next = event.currentTarget.valueAsNumber;
              setHeightText(event.currentTarget.value);
              if (locked && next > 0) setWidthText(String(round(next * ratio)));
            }}
          />
        </div>
        <div className="relative flex shrink-0 items-center">
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-1/4 bottom-1/4 left-0 w-2 rounded-r-md border-y border-r",
              locked ? "border-primary" : "border-border",
            )}
          />
          <IconButton
            label={locked ? en.unlockRatio : en.lockRatio}
            icon={locked ? <Link className="h-4 w-4" /> : <Unlink className="h-4 w-4" />}
            aria-pressed={locked}
            className={cn("ml-2", locked ? "text-primary" : "text-muted-foreground")}
            onClick={() => setLocked((value) => !value)}
          />
        </div>
      </div>
      <UnitSelect unit={unit} onUnitChange={onUnitChange} />
      <Button className="h-8 w-full" disabled={!valid || !changed} onClick={apply}>
        {en.apply}
      </Button>
      <InspectorSection label={en.sizePresets} separator>
        <ResizePresets
          groups={config.page.resizePresets}
          activePreset={activePreset}
          more={en.morePresets}
          less={t("gallery.less")}
          onSelect={(preset) =>
            run(() => engine.scene.resizePage(pageId, preset.width, preset.height))
          }
        />
      </InspectorSection>
    </div>
  );
};
