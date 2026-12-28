import type { EditxEngine } from "@editx/engine";
import { Input, Section } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";

interface OpacitySectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const OpacitySection: React.FC<OpacitySectionProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const opacity = engine.block.getOpacity(blockId);

  return (
    <Section label={en.opacity} separator>
      <Input
        type="number"
        aria-label={en.opacity}
        suffix="%"
        min={0}
        max={100}
        step={1}
        required
        defaultValue={Math.round(opacity * 100)}
        key={`${blockId}-layer-opacity-${opacity}`}
        disabled={!styleEditable}
        onBlur={(event) => {
          const value = event.currentTarget.valueAsNumber;
          if (Number.isFinite(value) && value >= 0 && value <= 100) {
            run(() => engine.block.setOpacity(blockId, value / 100));
          } else {
            event.currentTarget.reportValidity();
            event.currentTarget.value = event.currentTarget.defaultValue;
          }
        }}
      />
    </Section>
  );
};
