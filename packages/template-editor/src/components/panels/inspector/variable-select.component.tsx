import type { TemplateVariable } from "@editx/engine";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@editx/ui";
import type React from "react";

interface VariableSelectProps {
  label: string;
  type: TemplateVariable["type"];
  value: string;
  variables: readonly TemplateVariable[];
  disabled?: boolean;
  onChange: (value: string) => void;
}

export const VariableSelect: React.FC<VariableSelectProps> = (props) => {
  const { label, type, value, variables, disabled, onChange } = props;
  const options = variables.filter((variable) => variable.type === type);

  return (
    <Select
      value={value || "__none"}
      disabled={disabled || !options.length}
      onValueChange={(next) => onChange(next === "__none" ? "" : next)}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none">{label}</SelectItem>
        {options.map((variable) => (
          <SelectItem key={variable.id} value={variable.id}>
            {variable.key}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
