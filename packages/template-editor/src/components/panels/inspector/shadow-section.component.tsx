import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { ColorSwatch, Input, Section, SwitchField } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";

interface ShadowSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const ShadowSection: React.FC<ShadowSectionProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const enabled = engine.block.isShadowEnabled(blockId);
  const color = engine.block.getShadowColor(blockId);
  const offsetX = engine.block.getShadowOffsetX(blockId);
  const offsetY = engine.block.getShadowOffsetY(blockId);
  const blur = engine.block.getShadowBlur(blockId);

  return (
    <Section label={en.shadow} separator>
      <fieldset disabled={!styleEditable} className="min-w-0 border-0 p-0">
        <SwitchField
          label={en.shadow}
          checked={enabled}
          onChange={(next) => run(() => engine.block.setShadowEnabled(blockId, next))}
        >
          <ColorSwatch
            aria-label={en.shadowColor}
            value={colorToHex(color)}
            onChange={(event) =>
              run(() => engine.block.setShadowColor(blockId, hexToColor(event.currentTarget.value)))
            }
          />
          <div className="grid grid-cols-2 gap-2">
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
              <Input
                key={`${blockId}-${label}-${value}`}
                type="number"
                aria-label={label}
                label={label}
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
            ))}
          </div>
        </SwitchField>
      </fieldset>
    </Section>
  );
};
