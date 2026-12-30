import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { InspectorRow } from "../inspector/inspector-row.component";
import { type PageUnit, pageUnits } from "./page-units";

interface UnitSelectProps {
  unit: PageUnit;
  onUnitChange: (unit: PageUnit) => void;
}

export const UnitSelect: React.FC<UnitSelectProps> = (props) => {
  const { unit, onUnitChange } = props;

  return (
    <InspectorRow label={en.unit}>
      <Select value={unit} onValueChange={(value) => onUnitChange(value as PageUnit)}>
        <SelectTrigger aria-label={en.unit} className="h-8 w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(pageUnits) as PageUnit[]).map((value) => (
            <SelectItem key={value} value={value}>
              {value}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </InspectorRow>
  );
};
