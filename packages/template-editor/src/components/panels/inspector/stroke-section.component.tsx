import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { ColorSwatch, Input, Section, SwitchField } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";

interface StrokeSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const StrokeSection: React.FC<StrokeSectionProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const enabled = engine.block.isStrokeEnabled(blockId);
  const color = engine.block.getStrokeColor(blockId);
  const width = engine.block.getStrokeWidth(blockId);

  return (
    <Section label={en.stroke} separator>
      <fieldset disabled={!styleEditable} className="min-w-0 border-0 p-0">
        <SwitchField
          label={en.stroke}
          checked={enabled}
          onChange={(next) => run(() => engine.block.setStrokeEnabled(blockId, next))}
        >
          <div className="flex items-center gap-2">
            <ColorSwatch
              aria-label={en.strokeColor}
              value={colorToHex(color)}
              onChange={(event) =>
                run(() =>
                  engine.block.setStrokeColor(blockId, hexToColor(event.currentTarget.value)),
                )
              }
            />
            <Input
              type="number"
              aria-label={en.strokeWidth}
              label={en.strokeWidth}
              className="min-w-0 flex-1"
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
          </div>
        </SwitchField>
      </fieldset>
    </Section>
  );
};
