import type { EditxEngine } from "@editx/engine";
import {
  Input,
  Section,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";

interface ShapeSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const ShapeSection: React.FC<ShapeSectionProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const shape = engine.block.getShape(blockId);
  const kind = engine.block.getKind(blockId) || "rect";
  const cornerRadius = shape === null ? 0 : engine.block.getFloat(shape, "shape/rect/cornerRadius");
  const { width, height } = engine.block.getSize(blockId);
  const maxRadius = Math.min(width, height) / 2;

  return (
    <Section label={en.shape} separator>
      <Select
        value={kind}
        disabled={!styleEditable}
        onValueChange={(value: string) =>
          run(() =>
            engine.block.setShapeGeometry(
              blockId,
              value === "rect"
                ? { type: "rect" }
                : value === "ellipse"
                  ? { type: "ellipse" }
                  : value === "polygon"
                    ? { type: "polygon", sides: 6 }
                    : { type: "star", points: 5, innerDiameter: 0.5 },
            ),
          )
        }
      >
        <SelectTrigger aria-label={en.shape}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(["rect", "ellipse", "polygon", "star"] as const).map((value) => (
            <SelectItem key={value} value={value}>
              {value === "rect"
                ? en.rect
                : value === "ellipse"
                  ? en.ellipse
                  : value === "polygon"
                    ? en.polygon
                    : en.star}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {kind === "rect" && shape !== null && (
        <Input
          type="number"
          aria-label={en.cornerRadius}
          label={en.cornerRadius}
          min={0}
          max={maxRadius}
          step="any"
          defaultValue={cornerRadius}
          key={`${blockId}-corner-radius-${cornerRadius}`}
          disabled={!styleEditable}
          onBlur={(event) => {
            const field = event.currentTarget;
            const value = field.valueAsNumber;
            if (!Number.isFinite(value) || value < 0 || value > maxRadius) {
              field.reportValidity();
              field.value = field.defaultValue;
            } else if (value !== cornerRadius) {
              run(() =>
                engine.block.setShapeGeometry(blockId, { type: "rect", cornerRadius: value }),
              );
            }
          }}
        />
      )}
    </Section>
  );
};
