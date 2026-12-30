import type { EditxEngine } from "@editx/engine";
import { Input } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";

export interface TransformFieldsProps {
  engine: EditxEngine;
  blockId: number;
  movable: boolean;
  resizable: boolean;
  rotatable: boolean;
  run: (action: () => void) => void;
  includeRotation?: boolean;
}

function commit(
  event: React.FocusEvent<HTMLInputElement>,
  min: number,
  update: (value: number) => void,
) {
  const field = event.currentTarget;
  const value = field.valueAsNumber;
  if (!Number.isFinite(value) || value < min) {
    field.reportValidity();
    field.value = field.defaultValue;
    return;
  }
  if (value !== Number(field.defaultValue)) update(value);
}

export const TransformFields: React.FC<TransformFieldsProps> = (props) => {
  const { engine, blockId, movable, resizable, rotatable, run, includeRotation = true } = props;
  const position = engine.block.getPosition(blockId);
  const size = engine.block.getSize(blockId);
  const rotation = engine.block.getRotation(blockId);

  return (
    <>
      <InspectorSection label={en.position}>
        <InspectorRow label={en.axisX}>
          <Input
            type="number"
            aria-label={en.positionX}
            defaultValue={position.x}
            step="any"
            required
            disabled={!movable}
            key={`${blockId}-x-${position.x}`}
            onBlur={(event) =>
              commit(event, -Infinity, (x) =>
                run(() => engine.block.setPosition(blockId, x, position.y)),
              )
            }
          />
        </InspectorRow>
        <InspectorRow label={en.axisY}>
          <Input
            type="number"
            aria-label={en.positionY}
            defaultValue={position.y}
            step="any"
            required
            disabled={!movable}
            key={`${blockId}-y-${position.y}`}
            onBlur={(event) =>
              commit(event, -Infinity, (y) =>
                run(() => engine.block.setPosition(blockId, position.x, y)),
              )
            }
          />
        </InspectorRow>
      </InspectorSection>
      <InspectorSection label={en.dimensions} separator>
        <InspectorRow label={en.width}>
          <Input
            type="number"
            aria-label={en.width}
            min={1}
            defaultValue={size.width}
            step="any"
            required
            disabled={!resizable}
            key={`${blockId}-width-${size.width}`}
            onBlur={(event) =>
              commit(event, 1, (width) =>
                run(() => engine.block.setSize(blockId, width, size.height)),
              )
            }
          />
        </InspectorRow>
        <InspectorRow label={en.height}>
          <Input
            type="number"
            aria-label={en.height}
            min={1}
            defaultValue={size.height}
            step="any"
            required
            disabled={!resizable}
            key={`${blockId}-height-${size.height}`}
            onBlur={(event) =>
              commit(event, 1, (height) =>
                run(() => engine.block.setSize(blockId, size.width, height)),
              )
            }
          />
        </InspectorRow>
      </InspectorSection>
      {includeRotation && (
        <InspectorRow label={en.rotation}>
          <Input
            type="number"
            aria-label={en.rotation}
            defaultValue={rotation}
            step="any"
            required
            disabled={!rotatable}
            key={`${blockId}-rotation-${rotation}`}
            onBlur={(event) =>
              commit(event, -Infinity, (value) =>
                run(() => engine.block.setRotation(blockId, value)),
              )
            }
          />
        </InspectorRow>
      )}
    </>
  );
};
