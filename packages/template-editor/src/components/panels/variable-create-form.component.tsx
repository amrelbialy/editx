import type { EditxEngine, TemplateVariableDefinition } from "@editx/engine";
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SwitchField,
} from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../i18n/en";
import { createDefinition, variableTypes } from "./variable-value";

interface VariableCreateFormProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  onCreated: () => void;
}

export const VariableCreateForm: React.FC<VariableCreateFormProps> = (props) => {
  const { engine, run, onCreated } = props;
  const [key, setKey] = useState("");
  const [type, setType] = useState<TemplateVariableDefinition["type"]>("text");
  const [required, setRequired] = useState(false);
  const [options, setOptions] = useState("");

  return (
    <div className="flex flex-col gap-2">
      <Input
        aria-label={en.variableKey}
        placeholder={en.variableKey}
        value={key}
        onChange={(event) => setKey(event.currentTarget.value)}
      />
      <Select value={type} onValueChange={(value) => setType(value as typeof type)}>
        <SelectTrigger aria-label={en.variableType}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {variableTypes.map((value) => (
            <SelectItem key={value} value={value}>
              {value}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {type === "enum" && (
        <Input
          aria-label={en.variableOptions}
          placeholder={en.variableOptions}
          value={options}
          onChange={(event) => setOptions(event.currentTarget.value)}
        />
      )}
      <SwitchField label={en.required} checked={required} onChange={setRequired} />
      <Button
        size="sm"
        disabled={!key.trim() || (type === "enum" && !options.trim())}
        onClick={() => {
          run(() => {
            engine.template.createVariable(
              createDefinition(
                type,
                key,
                required,
                options
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean),
              ),
            );
            onCreated();
          });
        }}
      >
        {en.addVariable}
      </Button>
    </div>
  );
};
