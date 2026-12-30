import type { EditxEngine, ShapeGeometry } from "@editx/engine";
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { useTranslation } from "../../../properties/i18n-context";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";

interface ShapeSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

const shapeOptions = [
  { label: en.rect, geometry: { type: "rect" } },
  { label: en.ellipse, geometry: { type: "ellipse" } },
  { label: en.polygon, geometry: { type: "polygon", sides: 6 } },
  { label: en.star, geometry: { type: "star", points: 5, innerDiameter: 0.5 } },
] satisfies { label: string; geometry: ShapeGeometry }[];

export const ShapeSection: React.FC<ShapeSectionProps> = (props) => {
  const { engine, blockId, styleEditable, run } = props;
  const { t } = useTranslation();
  const shape = engine.block.getShape(blockId);
  const kind = engine.block.getKind(shape ?? blockId) || "rect";
  const cornerRadius = shape === null ? 0 : engine.block.getFloat(shape, "shape/rect/cornerRadius");
  const { width, height } = engine.block.getSize(blockId);
  const maxRadius = Math.min(width, height) / 2;

  return (
    <InspectorSection label={en.shape} separator>
      <InspectorRow label={en.shapeType}>
        <Select
          value={kind}
          disabled={!styleEditable}
          onValueChange={(value) => {
            const option = shapeOptions.find(({ geometry }) => geometry.type === value);
            if (option) run(() => engine.block.setShapeGeometry(blockId, option.geometry));
          }}
        >
          <SelectTrigger aria-label={en.shape}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(kind === "path" || kind === "line") && (
              <SelectItem value={kind} disabled>
                {en[kind]}
              </SelectItem>
            )}
            {shapeOptions.map(({ geometry, label }) => (
              <SelectItem key={geometry.type} value={geometry.type}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InspectorRow>
      {kind === "rect" && shape !== null && (
        <InspectorRow label={en.cornerRadius}>
          <Input
            type="number"
            aria-label={en.cornerRadius}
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
        </InspectorRow>
      )}
      <PropertyLink panel="shape" label={t("inspector.shapeSettings")} />
    </InspectorSection>
  );
};
