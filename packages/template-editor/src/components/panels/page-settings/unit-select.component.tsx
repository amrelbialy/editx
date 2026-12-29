import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { type PageUnit, pageUnits } from "./page-units";

interface UnitSelectProps {
  unit: PageUnit;
  onUnitChange: (unit: PageUnit) => void;
}

export const UnitSelect: React.FC<UnitSelectProps> = (props) => {
  const { unit, onUnitChange } = props;

  return (
    <div className="flex items-center gap-1.5 text-sm">
      <span className="w-12 shrink-0 text-muted-foreground">{en.unit}</span>
      <Select value={unit} onValueChange={(value) => onUnitChange(value as PageUnit)}>
        <SelectTrigger aria-label={en.unit} className="h-8 flex-1">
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
    </div>
  );
};
