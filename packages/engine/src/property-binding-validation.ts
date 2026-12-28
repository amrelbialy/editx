import type { BlockData, Color, PropertyValue } from "./block";
import { validateColor } from "./document-text-validation";
import { EDITX_TEMPLATE_SCHEMA_VERSION } from "./document-types";
import {
  hasOwn,
  isFiniteNumber,
  isRecord,
  isString,
  ValidationContext,
} from "./document-validation-context";
import { isTargetValueValid, resolvePropertyTarget } from "./property-binding-registry";
import { propertyValuesEqual } from "./property-binding-resolution";
import type {
  TemplateBindableProperty,
  TemplatePropertyBinding,
  TemplatePropertyBindingDefinition,
} from "./property-binding-types";
import { readBindingDirection } from "./template-binding-validation";
import type { TemplateVariable } from "./template-variable-types";

const properties = new Set<TemplateBindableProperty>([
  "fillColor",
  "strokeColor",
  "opacity",
  "strokeWidth",
  "visible",
]);
const variableTypes = {
  fillColor: "color",
  strokeColor: "color",
  opacity: "number",
  strokeWidth: "number",
  visible: "boolean",
} as const;

export function clonePropertyBinding(binding: TemplatePropertyBinding): TemplatePropertyBinding {
  return Object.freeze({
    ...binding,
    authoredValue:
      typeof binding.authoredValue === "object"
        ? Object.freeze({ ...binding.authoredValue })
        : binding.authoredValue,
  }) as TemplatePropertyBinding;
}

export function clonePropertyBindingDefinition(
  value: unknown,
  context = new ValidationContext(),
): TemplatePropertyBindingDefinition {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Property binding definition must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid property binding definition");
  }
  context.field(
    value,
    "variableId",
    (item): item is string => isString(item) && item.length > 0,
    "Binding variableId must be a non-empty string",
  );
  if (
    !hasOwn(value, "blockId") ||
    typeof value.blockId !== "number" ||
    !Number.isSafeInteger(value.blockId) ||
    value.blockId < 0
  )
    context.at("blockId").fail("INVALID_FIELD", "Binding blockId must be a valid block ID");
  context.field(
    value,
    "property",
    (item): item is TemplateBindableProperty =>
      typeof item === "string" && properties.has(item as TemplateBindableProperty),
    "Unsupported bindable property",
  );
  const direction = readBindingDirection(value.direction, context.at("direction"), false);
  if (direction === "two-way" && value.property !== "fillColor" && value.property !== "strokeColor")
    context
      .at("direction")
      .fail("INVALID_FIELD", "Two-way direction is supported only for color properties");
  context.throwIfInvalid();
  return Object.freeze({
    variableId: value.variableId as string,
    blockId: value.blockId as number,
    property: value.property as TemplateBindableProperty,
    direction,
  }) as TemplatePropertyBindingDefinition;
}

function readAuthoredValue(
  value: unknown,
  property: TemplateBindableProperty,
  context: ValidationContext,
): Color | number | boolean {
  if (property === "fillColor" || property === "strokeColor") {
    validateColor(value, context);
    return value as Color;
  }
  if (property === "visible") {
    if (typeof value !== "boolean") context.fail("INVALID_FIELD", "Authored value must be boolean");
    return value as boolean;
  }
  if (!isFiniteNumber(value) || !isTargetValueValid(property, value))
    context.fail("INVALID_FIELD", `Authored ${property} value is out of range`);
  return value as number;
}

function blockStore(blocks: readonly BlockData[]) {
  const map = new Map(blocks.map((block) => [block.id, block]));
  return {
    get: (id: number) => map.get(id),
    getKind: (id: number) => map.get(id)?.kind ?? "",
  };
}

export function readPropertyBindings(
  value: unknown,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  usedIds: ReadonlySet<string>,
  context: ValidationContext,
  requireDirection = true,
): readonly TemplatePropertyBinding[] {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "Template propertyBindings must be an array");
    return Object.freeze([]);
  }
  const ids = new Set(usedIds);
  const targets = new Set<string>();
  const variableMap = new Map(variables.map((variable) => [variable.id, variable]));
  const store = blockStore(blocks);
  const result = value.map((candidate, index) => {
    const item = context.at(index);
    const definition = clonePropertyBindingDefinition(candidate, item);
    const id = isRecord(candidate) && isString(candidate.id) ? candidate.id : "";
    if (id === "" || ids.has(id))
      item.at("id").fail("INVALID_FIELD", "Binding id must be non-empty and unique");
    ids.add(id);
    const variable = variableMap.get(definition.variableId);
    if (!variable) item.at("variableId").fail("INVALID_FIELD", "Binding variable does not exist");
    else if (variable.type !== variableTypes[definition.property])
      item.at("variableId").fail("INVALID_FIELD", "Variable type does not match property");
    const target = resolvePropertyTarget(store as never, definition.blockId, definition.property);
    if (!store.get(definition.blockId))
      item.at("blockId").fail("MISSING_BLOCK_REFERENCE", "Binding block does not exist");
    else if (!target)
      item.at("property").fail("INVALID_FIELD", "Property is not bindable on this target");
    const targetKey = target ? `${target.blockId}/${target.key}` : null;
    if (targetKey !== null && targets.has(targetKey))
      item.at("property").fail("INVALID_FIELD", "Property target is already bound");
    if (targetKey !== null) targets.add(targetKey);
    if (!isRecord(candidate) || !hasOwn(candidate, "authoredValue"))
      item.at("authoredValue").fail("MISSING_FIELD", "Authored value is required");
    const authoredValue = readAuthoredValue(
      isRecord(candidate) ? candidate.authoredValue : undefined,
      definition.property,
      item.at("authoredValue"),
    );
    const direction = readBindingDirection(
      isRecord(candidate) ? candidate.direction : undefined,
      item.at("direction"),
      requireDirection,
    );
    if (variable && target) {
      const materialized = blocks.find((block) => block.id === target.blockId)?.properties[
        target.key
      ];
      const expected = variable.currentValue ?? authoredValue;
      if (!propertyValuesEqual(materialized, expected))
        item.at("blockId").fail("INVALID_FIELD", "Materialized property value is inconsistent");
      if (!isTargetValueValid(definition.property, expected as PropertyValue))
        item.at("variableId").fail("INVALID_FIELD", "Resolved property value is out of range");
    }
    return clonePropertyBinding({
      id,
      ...definition,
      direction,
      authoredValue,
    } as TemplatePropertyBinding);
  });
  context.throwIfInvalid();
  return Object.freeze(result);
}

export function readVersionedPropertyBindings(
  payload: Record<string, unknown>,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  usedIds: ReadonlySet<string>,
  context: ValidationContext,
): readonly TemplatePropertyBinding[] {
  if (
    payload.schemaVersion !== 5 &&
    payload.schemaVersion !== 6 &&
    payload.schemaVersion !== 7 &&
    payload.schemaVersion !== 8 &&
    payload.schemaVersion !== EDITX_TEMPLATE_SCHEMA_VERSION
  )
    return Object.freeze([]);
  if (hasOwn(payload, "propertyBindings"))
    return readPropertyBindings(
      payload.propertyBindings,
      variables,
      blocks,
      usedIds,
      context.at("propertyBindings"),
      payload.schemaVersion === EDITX_TEMPLATE_SCHEMA_VERSION,
    );
  context.at("propertyBindings").fail("MISSING_FIELD", "Template propertyBindings are required");
  return Object.freeze([]);
}
