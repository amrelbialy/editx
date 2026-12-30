import type { EditxEngine } from "@editx/engine";
import { Input, SwitchField } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { InspectorRow } from "./inspector-row.component";
import { PropertyVariableControl } from "./property-variable-control.component";

interface AppearanceBindingRowsProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const AppearanceBindingRows: React.FC<AppearanceBindingRowsProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const opacity = engine.block.getOpacity(blockId);
  return (
    <>
      <InspectorRow label={en.opacity}>
        <PropertyVariableControl
          engine={engine}
          blockId={blockId}
          property="opacity"
          disabled={!styleEditable}
          run={run}
        >
          <Input
            type="number"
            aria-label={en.opacity}
            suffix="%"
            min={0}
            max={100}
            step="any"
            required
            defaultValue={Math.round(opacity * 100)}
            key={`${blockId}-opacity-${opacity}`}
            disabled={!styleEditable}
            onBlur={(event) => {
              const field = event.currentTarget;
              if (!field.validity.valid) {
                field.reportValidity();
                field.value = field.defaultValue;
              } else if (field.value !== field.defaultValue) {
                run(() => engine.block.setOpacity(blockId, field.valueAsNumber / 100));
              }
            }}
          />
        </PropertyVariableControl>
      </InspectorRow>
      <InspectorRow label={en.propertyName("visible")}>
        <PropertyVariableControl
          engine={engine}
          blockId={blockId}
          property="visible"
          disabled={!styleEditable}
          run={run}
        >
          <SwitchField
            label={en.propertyName("visible")}
            hideLabel
            checked={engine.block.isVisible(blockId)}
            disabled={!styleEditable}
            onChange={(visible) => run(() => engine.block.setVisible(blockId, visible))}
          />
        </PropertyVariableControl>
      </InspectorRow>
    </>
  );
};
