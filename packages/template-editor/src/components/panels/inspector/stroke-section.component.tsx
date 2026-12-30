import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { ColorSwatch, Input, SwitchField } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { useTranslation } from "../../../properties/i18n-context";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";

interface StrokeSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const StrokeSection: React.FC<StrokeSectionProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const { t } = useTranslation();
  const enabled = engine.block.isStrokeEnabled(blockId);
  const color = engine.block.getStrokeColor(blockId);
  const width = engine.block.getStrokeWidth(blockId);

  return (
    <InspectorSection
      label={en.stroke}
      separator
      action={
        <SwitchField
          label={en.stroke}
          hideLabel
          checked={enabled}
          disabled={!styleEditable}
          onChange={(next) => run(() => engine.block.setStrokeEnabled(blockId, next))}
        />
      }
    >
      {enabled && (
        <fieldset
          disabled={!styleEditable}
          className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
        >
          <InspectorRow label={en.strokeColor}>
            <ColorSwatch
              aria-label={en.strokeColor}
              value={colorToHex(color)}
              onChange={(event) =>
                run(() =>
                  engine.block.setStrokeColor(blockId, hexToColor(event.currentTarget.value)),
                )
              }
            />
          </InspectorRow>
          <InspectorRow label={en.strokeWidth}>
            <Input
              type="number"
              aria-label={en.strokeWidth}
              min={0}
              max={100}
              step="any"
              required
              defaultValue={width}
              key={`${blockId}-stroke-width-${width}`}
              onBlur={(event) => {
                const field = event.currentTarget;
                const next = field.valueAsNumber;
                if (!Number.isFinite(next) || next < 0 || next > 100) {
                  field.reportValidity();
                  field.value = field.defaultValue;
                } else if (next !== width) {
                  run(() => engine.block.setStrokeWidth(blockId, next));
                }
              }}
            />
          </InspectorRow>
        </fieldset>
      )}
      <PropertyLink panel="stroke" label={t("inspector.strokeSettings")} />
    </InspectorSection>
  );
};
