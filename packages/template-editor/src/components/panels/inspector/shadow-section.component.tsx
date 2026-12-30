import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { ColorSwatch, Input, SwitchField } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { useTranslation } from "../../../properties/i18n-context";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";

interface ShadowSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const ShadowSection: React.FC<ShadowSectionProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const { t } = useTranslation();
  const enabled = engine.block.isShadowEnabled(blockId);
  const color = engine.block.getShadowColor(blockId);
  const offsetX = engine.block.getShadowOffsetX(blockId);
  const offsetY = engine.block.getShadowOffsetY(blockId);
  const blur = engine.block.getShadowBlur(blockId);

  return (
    <InspectorSection
      label={en.shadow}
      separator
      action={
        <SwitchField
          label={en.shadow}
          hideLabel
          checked={enabled}
          disabled={!styleEditable}
          onChange={(next) => run(() => engine.block.setShadowEnabled(blockId, next))}
        />
      }
    >
      {enabled && (
        <fieldset
          disabled={!styleEditable}
          className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
        >
          <InspectorRow label={en.shadowColor}>
            <ColorSwatch
              aria-label={en.shadowColor}
              value={colorToHex(color)}
              onChange={(event) =>
                run(() =>
                  engine.block.setShadowColor(blockId, hexToColor(event.currentTarget.value)),
                )
              }
            />
          </InspectorRow>
          {(
            [
              {
                label: en.shadowOffsetX,
                value: offsetX,
                min: -500,
                update: (next: number) => engine.block.setShadowOffsetX(blockId, next),
              },
              {
                label: en.shadowOffsetY,
                value: offsetY,
                min: -500,
                update: (next: number) => engine.block.setShadowOffsetY(blockId, next),
              },
              {
                label: en.shadowBlur,
                value: blur,
                min: 0,
                update: (next: number) => engine.block.setShadowBlur(blockId, next),
              },
            ] as const
          ).map(({ label, value, min, update }) => (
            <InspectorRow key={`${blockId}-${label}-${value}`} label={label}>
              <Input
                type="number"
                aria-label={label}
                min={min}
                max={500}
                step="any"
                required
                defaultValue={value}
                onBlur={(event) => {
                  const field = event.currentTarget;
                  const next = field.valueAsNumber;
                  if (!Number.isFinite(next) || next < min || next > 500) {
                    field.reportValidity();
                    field.value = field.defaultValue;
                  } else if (next !== value) {
                    run(() => update(next));
                  }
                }}
              />
            </InspectorRow>
          ))}
        </fieldset>
      )}
      <PropertyLink panel="shadow" label={t("inspector.shadowSettings")} />
    </InspectorSection>
  );
};
