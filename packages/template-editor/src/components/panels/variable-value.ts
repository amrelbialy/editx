import {
  colorToHex,
  hexToColor,
  type TemplateVariable,
  type TemplateVariableDefinition,
} from "@editx/engine";

export const variableTypes: readonly TemplateVariableDefinition["type"][] = [
  "text",
  "rich-text",
  "image",
  "color",
  "number",
  "boolean",
  "enum",
];

export function createDefinition(
  type: TemplateVariableDefinition["type"],
  key: string,
  required: boolean,
  options: readonly string[] = [],
): TemplateVariableDefinition {
  const base = { key: key.trim(), required, defaultValue: null };
  return type === "enum" ? { ...base, type, options } : { ...base, type };
}

export function updateDefinition(
  variable: TemplateVariable,
  key: string,
  required: boolean,
): TemplateVariableDefinition {
  const base = { key: key.trim(), required, defaultValue: variable.defaultValue };
  switch (variable.type) {
    case "enum": {
      const current = variable as Extract<TemplateVariable, { type: "enum" }>;
      return {
        key: base.key,
        required,
        defaultValue: current.defaultValue,
        type: "enum",
        options: current.options,
      };
    }
    case "text":
    case "rich-text":
    case "image":
    case "color":
    case "number":
    case "boolean":
      return { ...base, type: variable.type } as TemplateVariableDefinition;
  }
}

export function formatVariableValue(variable: TemplateVariable): string {
  const value = variable.currentValue;
  if (value === null) return "";
  if (variable.type === "color")
    return colorToHex((variable as Extract<TemplateVariable, { type: "color" }>).currentValue!);
  if (variable.type === "image") {
    const image = (variable as Extract<TemplateVariable, { type: "image" }>).currentValue!;
    return `${image.sourceId}:${image.assetId}`;
  }
  if (variable.type === "rich-text")
    return (variable as Extract<TemplateVariable, { type: "rich-text" }>)
      .currentValue!.map((run) => run.text)
      .join("");
  return String(value);
}

export function parseVariableValue(
  variable: TemplateVariable,
  value: string,
): TemplateVariableDefinition["defaultValue"] {
  if (!value) return null;
  switch (variable.type) {
    case "number": {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new TypeError("Enter a valid number.");
      return parsed;
    }
    case "boolean":
      return value === "true";
    case "color":
      return hexToColor(value);
    case "image": {
      const separator = value.indexOf(":");
      if (separator <= 0 || separator === value.length - 1)
        throw new TypeError("Use sourceId:assetId for image values.");
      return { sourceId: value.slice(0, separator), assetId: value.slice(separator + 1) };
    }
    case "rich-text":
      return [{ text: value, style: {} }];
    case "text":
    case "enum":
      return value;
  }
}
