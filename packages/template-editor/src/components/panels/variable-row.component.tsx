import type {
  EditxEngine,
  ImageAssetReference,
  TemplateVariable,
  TemplateVariableDefinition,
} from "@editx/engine";
import {
  Button,
  ColorSwatch,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SwitchField,
} from "@editx/ui";
import { Trash2 } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { en } from "../../i18n/en";
import { formatVariableValue, parseVariableValue, updateDefinition } from "./variable-value";

interface VariableRowProps {
  engine: EditxEngine;
  variable: TemplateVariable;
  run: (action: () => void) => void;
  personalization?: boolean;
  updateValue?: (
    variable: TemplateVariable,
    value: TemplateVariableDefinition["defaultValue"],
  ) => void | Promise<void>;
}

export const VariableRow: React.FC<VariableRowProps> = (props) => {
  const { engine, variable, run, personalization = false, updateValue } = props;
  const [key, setKey] = useState(variable.key);
  const [value, setValue] = useState(() => formatVariableValue(variable));
  const [error, setError] = useState("");

  useEffect(() => {
    setKey(variable.key);
    setValue(formatVariableValue(variable));
  }, [variable]);

  const saveDefinition = (nextKey: string, required = variable.required) => {
    if (!nextKey.trim() || (nextKey === variable.key && required === variable.required)) return;
    run(() =>
      engine.template.updateVariable(variable.id, updateDefinition(variable, nextKey, required)),
    );
  };
  const saveValue = (next: string) => {
    try {
      const parsed = parseVariableValue(variable, next);
      if (updateValue) {
        void Promise.resolve(updateValue(variable, parsed))
          .then(() => setError(""))
          .catch((cause: unknown) =>
            setError(cause instanceof Error ? cause.message : String(cause)),
          );
        return;
      }
      if (variable.type === "image") {
        void engine.template
          .setImageVariableValue(variable.id, parsed as ImageAssetReference | null)
          .then(() => setError(""))
          .catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)));
      } else {
        run(() => engine.template.setVariableValue(variable.id, parsed));
        setError("");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  return (
    <div
      className={
        personalization
          ? "flex flex-col gap-2 rounded-md border border-border p-2"
          : "flex flex-col gap-2"
      }
    >
      <div className="flex items-center gap-2">
        <Input
          className="min-w-0 flex-1"
          aria-label={en.variableKey}
          value={key}
          readOnly={personalization}
          onChange={(event) => setKey(event.currentTarget.value)}
          onBlur={() => saveDefinition(key)}
        />
        {personalization && (
          <span className="shrink-0 rounded bg-muted px-1.5 py-1 text-xs">{variable.type}</span>
        )}
      </div>
      {variable.type === "boolean" ? (
        <Select
          value={value || "null"}
          onValueChange={(next) => {
            setValue(next === "null" ? "" : next);
            saveValue(next === "null" ? "" : next);
          }}
        >
          <SelectTrigger aria-label={en.variableValue}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="null">null</SelectItem>
            <SelectItem value="true">true</SelectItem>
            <SelectItem value="false">false</SelectItem>
          </SelectContent>
        </Select>
      ) : (
        <div className="flex items-center gap-2">
          {!personalization && variable.type === "color" && (
            <ColorSwatch
              aria-label={`${variable.key}: ${en.fillColor}`}
              value={formatVariableValue(variable) || "#000000"}
              onChange={(event) => {
                const next = event.currentTarget.value;
                setValue(next);
                saveValue(next);
              }}
            />
          )}
          <Input
            className="min-w-0 flex-1"
            aria-label={`${variable.key} ${en.variableValue}`}
            type={variable.type === "number" ? "number" : "text"}
            value={value}
            onChange={(event) => setValue(event.currentTarget.value)}
            onBlur={() => {
              if (value !== formatVariableValue(variable)) saveValue(value);
            }}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
      {!personalization && (
        <div className="flex items-center justify-between gap-2">
          <SwitchField
            label={`${en.required}: ${variable.key}`}
            checked={variable.required}
            onChange={(required) => saveDefinition(key, required)}
          />
          <Button
            size="sm"
            variant="ghost"
            className="shrink-0 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
            aria-label={en.deleteVariable(variable.key)}
            onClick={() => run(() => engine.template.removeVariable(variable.id))}
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            {en.delete}
          </Button>
        </div>
      )}
    </div>
  );
};
