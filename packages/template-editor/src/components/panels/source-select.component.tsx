import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@editx/ui";
import type React from "react";

interface SourceSelectProps {
  label: string;
  sources: readonly { id: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}

export const SourceSelect: React.FC<SourceSelectProps> = (props) => {
  const { label, sources, value, onChange } = props;
  if (sources.length < 2) return null;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {sources.map((source) => (
          <SelectItem key={source.id} value={source.id}>
            {source.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
