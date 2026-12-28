import type { BlockData, TextRun, TextRunStyle } from "./block";
import { TEXT_RUNS } from "./block";
import { validateTextRunStyle } from "./document-text-validation";
import { hasOwn, isRecord, isString, ValidationContext } from "./document-validation-context";
import {
  TEXT_BINDING_PROPERTY,
  type TemplateBinding,
  type TemplateBindingDefinition,
  type TemplateTextBindingDirection,
} from "./template-binding-types";
import {
  captureStylePattern,
  cloneStylePattern,
  normalizeStylePattern,
} from "./template-text-style-pattern";
import type { TemplateVariable } from "./template-variable-types";

export function cloneBinding(binding: TemplateBinding): TemplateBinding {
  return Object.freeze({ ...binding, stylePattern: cloneStylePattern(binding.stylePattern) });
}

export function cloneBindingDefinition(
  value: unknown,
  context = new ValidationContext(),
): TemplateBindingDefinition {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Binding definition must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid binding definition");
  }
  context.field(value, "variableId", isString, "Binding variableId must be a string");
  if (value.variableId === "")
    context.at("variableId").fail("INVALID_FIELD", "Binding variableId must not be empty");
  if (
    !hasOwn(value, "blockId") ||
    !Number.isSafeInteger(value.blockId) ||
    (value.blockId as number) < 0
  )
    context.at("blockId").fail("INVALID_FIELD", "Binding blockId must be a valid block ID");
  if (value.property !== TEXT_BINDING_PROPERTY)
    context.at("property").fail("INVALID_FIELD", "Unsupported binding property");
  const direction = readBindingDirection(value.direction, context.at("direction"), false);
  context.throwIfInvalid();
  return Object.freeze({
    variableId: value.variableId as string,
    blockId: value.blockId as number,
    property: TEXT_BINDING_PROPERTY,
    direction,
  });
}

export function readBindings(
  value: unknown,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  context: ValidationContext,
  requireDirection = true,
): readonly TemplateBinding[] {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "Template bindings must be an array");
    return Object.freeze([]);
  }
  const ids = new Set<string>();
  const targets = new Set<string>();
  const variableMap = new Map(variables.map((variable) => [variable.id, variable]));
  const blockMap = new Map(blocks.map((block) => [block.id, block]));
  const result = value.map((candidate, index) => {
    const item = context.at(index);
    const definition = cloneBindingDefinition(candidate, item);
    if (!isRecord(candidate) || !hasOwn(candidate, "id") || !isString(candidate.id)) {
      item.at("id").fail("INVALID_FIELD", "Binding id must be a non-empty string");
    }
    const id = isRecord(candidate) && typeof candidate.id === "string" ? candidate.id : "";
    if (id === "" || ids.has(id))
      item.at("id").fail("INVALID_FIELD", "Binding id must be non-empty and unique");
    ids.add(id);
    const variable = variableMap.get(definition.variableId);
    if (!variable) item.at("variableId").fail("INVALID_FIELD", "Binding variable does not exist");
    else if (variable.type !== "text")
      item.at("variableId").fail("INVALID_FIELD", "Text bindings require a text variable");
    const block = blockMap.get(definition.blockId);
    if (!block) item.at("blockId").fail("MISSING_BLOCK_REFERENCE", "Binding block does not exist");
    else if (block.type !== "text")
      item.at("blockId").fail("INVALID_BLOCK_TYPE", "Text bindings require a text block");
    const target = `${definition.blockId}/${definition.property}`;
    if (targets.has(target))
      item.at("blockId").fail("INVALID_FIELD", "A text block can have only one text binding");
    targets.add(target);
    const stylePattern =
      isRecord(candidate) && hasOwn(candidate, "stylePattern")
        ? readStylePattern(candidate.stylePattern, item.at("stylePattern"))
        : captureStylePattern(blockRuns(block));
    const direction = readBindingDirection(
      isRecord(candidate) ? candidate.direction : undefined,
      item.at("direction"),
      requireDirection,
    );
    return Object.freeze({ id, ...definition, direction, stylePattern });
  });
  context.throwIfInvalid();
  return Object.freeze(result);
}

export function readBindingDirection(
  value: unknown,
  context = new ValidationContext(),
  required = true,
): TemplateTextBindingDirection {
  if (value === undefined && !required) return "one-way";
  if (value !== "one-way" && value !== "two-way") {
    context.fail(
      value === undefined ? "MISSING_FIELD" : "INVALID_FIELD",
      "Binding direction must be one-way or two-way",
    );
    context.throwIfInvalid();
  }
  return value as TemplateTextBindingDirection;
}

export function readStylePattern(value: unknown, context: ValidationContext) {
  if (!Array.isArray(value) || value.length === 0) {
    context.fail("INVALID_FIELD", "Binding stylePattern must be a non-empty array");
    return captureStylePattern([]);
  }
  const segments = value.map((candidate, index) => {
    const item = context.at(index);
    if (!isRecord(candidate)) {
      item.fail("INVALID_FIELD", "Style pattern segment must be an object");
      return { weight: 1, style: {} };
    }
    if (
      !hasOwn(candidate, "weight") ||
      typeof candidate.weight !== "number" ||
      !Number.isSafeInteger(candidate.weight) ||
      candidate.weight <= 0
    )
      item
        .at("weight")
        .fail("INVALID_FIELD", "Style pattern weight must be a positive safe integer");
    if (!hasOwn(candidate, "style"))
      item.at("style").fail("MISSING_FIELD", "Style pattern segment style is required");
    else validateTextRunStyle(candidate.style, item.at("style"));
    return {
      weight:
        typeof candidate.weight === "number" &&
        Number.isSafeInteger(candidate.weight) &&
        candidate.weight > 0
          ? candidate.weight
          : 1,
      style: (isRecord(candidate.style) ? candidate.style : {}) as TextRunStyle,
    };
  });
  const totalWeight = segments.reduce((total, segment) => total + BigInt(segment.weight), 0n);
  if (totalWeight > BigInt(Number.MAX_SAFE_INTEGER)) {
    context.fail("INVALID_FIELD", "Style pattern total weight must be a safe integer");
  }
  context.throwIfInvalid();
  return normalizeStylePattern(segments);
}

function blockRuns(block: BlockData | undefined): TextRun[] {
  const value = block?.properties[TEXT_RUNS];
  return Array.isArray(value) ? (value as TextRun[]) : [];
}
