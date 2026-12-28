import type { BlockData, TextRunStyle } from "./block";
import { stylesEqual } from "./block/text-run-utils";
import { validateTextRunStyle } from "./document-text-validation";
import { EDITX_TEMPLATE_SCHEMA_VERSION } from "./document-types";
import { hasOwn, isRecord, isString, ValidationContext } from "./document-validation-context";
import type {
  TemplateInlineTextBinding,
  TemplateInlineTextBindingDefinition,
  TemplateInlineTextSegment,
  TemplateInlineTextSource,
} from "./inline-text-binding-types";
import { TEXT_BINDING_PROPERTY } from "./template-binding-types";
import { readStylePattern } from "./template-binding-validation";
import { cloneTextRunStyle } from "./template-text-style-pattern";
import type { TemplateVariable } from "./template-variable-types";

export function cloneInlineTextBinding(
  binding: TemplateInlineTextBinding,
): TemplateInlineTextBinding {
  return Object.freeze({
    id: binding.id,
    blockId: binding.blockId,
    property: TEXT_BINDING_PROPERTY,
    source: cloneInlineTextSource(binding.source),
  });
}

export function cloneInlineTextDefinition(
  value: unknown,
  variables?: readonly TemplateVariable[],
  context = new ValidationContext(),
): TemplateInlineTextBindingDefinition {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Inline text binding definition must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid inline text binding definition");
  }
  if (
    !hasOwn(value, "blockId") ||
    !Number.isSafeInteger(value.blockId) ||
    (value.blockId as number) < 0
  )
    context.at("blockId").fail("INVALID_FIELD", "Binding blockId must be a valid block ID");
  if (value.property !== TEXT_BINDING_PROPERTY)
    context.at("property").fail("INVALID_FIELD", "Unsupported binding property");
  const source = cloneInlineTextSource(value.source, variables, context.at("source"));
  context.throwIfInvalid();
  return Object.freeze({
    blockId: value.blockId as number,
    property: TEXT_BINDING_PROPERTY,
    source,
  });
}

export function cloneInlineTextSource(
  value: unknown,
  variables?: readonly TemplateVariable[],
  context = new ValidationContext(),
): TemplateInlineTextSource {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "Inline text source must be an array");
    context.throwIfInvalid();
    return Object.freeze([]);
  }
  const variableMap = variables && new Map(variables.map((variable) => [variable.id, variable]));
  const segments: TemplateInlineTextSegment[] = [];
  let hasVariable = false;
  value.forEach((candidate, index) => {
    const item = context.at(index);
    if (!isRecord(candidate)) {
      item.fail("INVALID_FIELD", "Inline text source segment must be an object");
      return;
    }
    if (candidate.kind === "literal") {
      item.field(candidate, "text", isString, "Literal text must be a string");
      if (!hasOwn(candidate, "style"))
        item.at("style").fail("MISSING_FIELD", "Literal style is required");
      else validateTextRunStyle(candidate.style, item.at("style"));
      if (typeof candidate.text !== "string" || candidate.text.length === 0) return;
      const style = cloneTextRunStyle(
        (isRecord(candidate.style) ? candidate.style : {}) as TextRunStyle,
      );
      const previous = segments[segments.length - 1];
      if (previous?.kind === "literal" && stylesEqual(previous.style, style)) {
        segments[segments.length - 1] = Object.freeze({
          kind: "literal",
          text: previous.text + candidate.text,
          style,
        });
      } else {
        segments.push(Object.freeze({ kind: "literal", text: candidate.text, style }));
      }
      return;
    }
    if (candidate.kind === "variable") {
      hasVariable = true;
      item.field(candidate, "variableId", isString, "Variable reference must be a string");
      if (candidate.variableId === "")
        item.at("variableId").fail("INVALID_FIELD", "Variable reference must not be empty");
      const variable =
        typeof candidate.variableId === "string"
          ? variableMap?.get(candidate.variableId)
          : undefined;
      if (variableMap && !variable)
        item.at("variableId").fail("INVALID_FIELD", "Referenced variable does not exist");
      else if (variable && variable.type !== "text")
        item.at("variableId").fail("INVALID_FIELD", "Inline text requires text variables");
      const stylePattern = readStylePattern(candidate.stylePattern, item.at("stylePattern"));
      segments.push(
        Object.freeze({
          kind: "variable",
          variableId: typeof candidate.variableId === "string" ? candidate.variableId : "",
          stylePattern,
        }),
      );
      return;
    }
    item.at("kind").fail("INVALID_FIELD", "Unsupported inline text source segment kind");
  });
  if (!hasVariable)
    context.fail("INVALID_FIELD", "Inline text source must contain a variable reference");
  context.throwIfInvalid();
  return Object.freeze(segments);
}

export function readInlineTextBindings(
  value: unknown,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  wholeBindings: readonly { readonly id: string; readonly blockId: number }[],
  context: ValidationContext,
): readonly TemplateInlineTextBinding[] {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "Inline text bindings must be an array");
    return Object.freeze([]);
  }
  const ids = new Set(wholeBindings.map((binding) => binding.id));
  const targets = new Set(wholeBindings.map((binding) => binding.blockId));
  const blockMap = new Map(blocks.map((block) => [block.id, block]));
  const result = value.map((candidate, index) => {
    const item = context.at(index);
    const definition = cloneInlineTextDefinition(candidate, variables, item);
    const id = isRecord(candidate) && isString(candidate.id) ? candidate.id : "";
    if (id === "" || ids.has(id))
      item.at("id").fail("INVALID_FIELD", "Binding id must be non-empty and unique");
    ids.add(id);
    const block = blockMap.get(definition.blockId);
    if (!block) item.at("blockId").fail("MISSING_BLOCK_REFERENCE", "Binding block does not exist");
    else if (block.type !== "text")
      item.at("blockId").fail("INVALID_BLOCK_TYPE", "Inline bindings require a text block");
    if (targets.has(definition.blockId))
      item.at("blockId").fail("INVALID_FIELD", "A text block can have only one text binding");
    targets.add(definition.blockId);
    return Object.freeze({ id, ...definition });
  });
  context.throwIfInvalid();
  return Object.freeze(result);
}

export function readVersionedInlineTextBindings(
  payload: Record<string, unknown>,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  bindings: readonly { readonly id: string; readonly blockId: number }[],
  context: ValidationContext,
): readonly TemplateInlineTextBinding[] {
  if (
    payload.schemaVersion !== 4 &&
    payload.schemaVersion !== 5 &&
    payload.schemaVersion !== 6 &&
    payload.schemaVersion !== 7 &&
    payload.schemaVersion !== 8 &&
    payload.schemaVersion !== EDITX_TEMPLATE_SCHEMA_VERSION
  )
    return Object.freeze([]);
  if (hasOwn(payload, "inlineTextBindings"))
    return readInlineTextBindings(
      payload.inlineTextBindings,
      variables,
      blocks,
      bindings,
      context.at("inlineTextBindings"),
    );
  context
    .at("inlineTextBindings")
    .fail("MISSING_FIELD", "Template inlineTextBindings are required");
  return Object.freeze([]);
}
