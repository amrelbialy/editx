import { cloneDocumentMetadata } from "./document-json";
import { validateColor, validateRuns } from "./document-text-validation";
import {
  hasOwn,
  isFiniteNumber,
  isRecord,
  isString,
  ValidationContext,
} from "./document-validation-context";
import type { TemplateVariable, TemplateVariableDefinition } from "./template-variable-types";

const types = new Set(["text", "rich-text", "image", "color", "number", "boolean", "enum"]);

function cloneJson<T>(value: T): T {
  return cloneDocumentMetadata({ value }, new ValidationContext()).value as T;
}

function validateImage(value: unknown, context: ValidationContext): boolean {
  if (!isRecord(value))
    return context.fail("INVALID_FIELD", "Image value must be an asset reference");
  let valid = true;
  if (Object.keys(value).some((key) => key !== "sourceId" && key !== "assetId")) {
    context.fail("INVALID_FIELD", "Image value must contain only sourceId and assetId");
    valid = false;
  }
  for (const key of ["sourceId", "assetId"]) {
    if (
      !context.field(
        value,
        key,
        (item): item is string => isString(item) && item.length > 0,
        "Image reference fields must be non-empty strings",
      )
    )
      valid = false;
  }
  return valid;
}

function validateValue(
  value: unknown,
  definition: TemplateVariableDefinition,
  context: ValidationContext,
): boolean {
  if (value === null) return true;
  switch (definition.type) {
    case "text":
      return (
        isString(value) || context.fail("INVALID_FIELD", "Text value must be a string or null")
      );
    case "rich-text":
      return validateRuns(value, context);
    case "image":
      return validateImage(value, context);
    case "color":
      return validateColor(value, context);
    case "number":
      return (
        isFiniteNumber(value) ||
        context.fail("INVALID_FIELD", "Number value must be finite or null")
      );
    case "boolean":
      return (
        typeof value === "boolean" ||
        context.fail("INVALID_FIELD", "Boolean value must be a boolean or null")
      );
    case "enum":
      return (
        (isString(value) && definition.options.includes(value)) ||
        context.fail("INVALID_FIELD", "Enum value must be null or one of its options")
      );
  }
}

export function cloneVariableDefinition(
  value: unknown,
  context = new ValidationContext().at("definition"),
): TemplateVariableDefinition {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Variable definition must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid variable definition");
  }
  context.field(
    value,
    "type",
    (item): item is string => isString(item) && types.has(item),
    "Variable type is unsupported",
  );
  context.field(
    value,
    "key",
    (item): item is string => isString(item) && item.length > 0,
    "Variable key must be a non-empty string",
  );
  context.field(
    value,
    "required",
    (item): item is boolean => typeof item === "boolean",
    "Variable required must be a boolean",
  );
  if (!hasOwn(value, "defaultValue"))
    context.at("defaultValue").fail("MISSING_FIELD", "Variable defaultValue is required");
  if (value.type === "enum") {
    context.field(value, "options", Array.isArray, "Enum options must be an array");
    if (Array.isArray(value.options)) {
      const seen = new Set<string>();
      value.options.forEach((option, index) => {
        if (!isString(option))
          context.at("options").at(index).fail("INVALID_FIELD", "Enum options must be strings");
        else if (seen.has(option))
          context.at("options").at(index).fail("INVALID_FIELD", "Enum options must be unique");
        else seen.add(option);
      });
    }
  }
  context.throwIfInvalid();
  const candidate = value as unknown as TemplateVariableDefinition;
  validateValue(value.defaultValue, candidate, context.at("defaultValue"));
  context.throwIfInvalid();
  return cloneJson(candidate);
}

export function cloneVariableValue<T extends TemplateVariableDefinition>(
  value: unknown,
  definition: T,
  context: ValidationContext,
): T["defaultValue"] {
  validateValue(value, definition, context);
  context.throwIfInvalid();
  return cloneJson(value) as T["defaultValue"];
}

export function cloneVariable(variable: TemplateVariable): TemplateVariable {
  return Object.freeze({
    ...cloneVariableDefinition(variable, new ValidationContext()),
    id: variable.id,
    currentValue: cloneVariableValue(
      variable.currentValue,
      variable,
      new ValidationContext().at("currentValue"),
    ),
  }) as TemplateVariable;
}

export function createVariableSnapshot(
  definition: TemplateVariableDefinition,
  id: string,
  currentValue: TemplateVariableDefinition["defaultValue"],
): TemplateVariable {
  return Object.freeze({ ...definition, id, currentValue }) as TemplateVariable;
}

export function readVariables(
  value: unknown,
  context = new ValidationContext().at("variables"),
): readonly TemplateVariable[] {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "Template variables must be an array");
    context.throwIfInvalid();
  }
  const ids = new Set<string>();
  const keys = new Set<string>();
  const result = (value as unknown[]).map((item, index) => {
    const itemContext = context.at(index);
    if (!isRecord(item)) {
      itemContext.fail("INVALID_FIELD", "Template variable must be an object");
      return null;
    }
    itemContext.field(
      item,
      "id",
      (id): id is string => isString(id) && id.length > 0,
      "Variable id must be a non-empty string",
    );
    if (!hasOwn(item, "currentValue"))
      itemContext.at("currentValue").fail("MISSING_FIELD", "Variable currentValue is required");
    const definition = cloneVariableDefinition(item, itemContext);
    if (isString(item.id) && ids.has(item.id))
      itemContext.at("id").fail("INVALID_FIELD", "Variable ids must be unique");
    if (keys.has(definition.key))
      itemContext.at("key").fail("INVALID_FIELD", "Variable keys must be unique");
    if (isString(item.id)) ids.add(item.id);
    keys.add(definition.key);
    const currentValue = cloneVariableValue(
      item.currentValue,
      definition,
      itemContext.at("currentValue"),
    );
    return Object.freeze({ ...definition, id: item.id as string, currentValue });
  });
  context.throwIfInvalid();
  return Object.freeze(result as TemplateVariable[]);
}
