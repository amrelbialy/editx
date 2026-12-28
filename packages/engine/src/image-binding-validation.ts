import type { BlockData, ImageSource } from "./block";
import { normalizeImageSource } from "./block/image-source";
import { EDITX_TEMPLATE_SCHEMA_VERSION } from "./document-types";
import { hasOwn, isRecord, isString, ValidationContext } from "./document-validation-context";
import type { TemplateImageBinding, TemplateImageBindingDefinition } from "./image-binding-types";
import { readBindingDirection } from "./template-binding-validation";
import type { TemplateVariable } from "./template-variable-types";

export function collectBindingIds(
  ...collections: ReadonlyArray<readonly { readonly id: string }[]>
): ReadonlySet<string> {
  return new Set(collections.flatMap((collection) => collection.map((binding) => binding.id)));
}

export function cloneImageBinding(binding: TemplateImageBinding): TemplateImageBinding {
  return Object.freeze({
    ...binding,
    authoredSource: Object.freeze({ ...binding.authoredSource }),
  });
}

export function cloneImageBindingDefinition(
  value: unknown,
  context = new ValidationContext(),
): TemplateImageBindingDefinition {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Image binding definition must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid image binding definition");
  }
  context.field(value, "variableId", isString, "Image binding variableId must be a string");
  if (value.variableId === "")
    context.at("variableId").fail("INVALID_FIELD", "variableId is empty");
  if (!Number.isSafeInteger(value.blockId) || (value.blockId as number) < 0)
    context.at("blockId").fail("INVALID_FIELD", "Image binding blockId is invalid");
  if (value.property !== "imageSource" && value.property !== "fillImageSource")
    context.at("property").fail("INVALID_FIELD", "Unsupported image binding property");
  const direction = readBindingDirection(value.direction, context.at("direction"), false);
  context.throwIfInvalid();
  return Object.freeze({
    variableId: value.variableId as string,
    blockId: value.blockId as number,
    property: value.property as TemplateImageBindingDefinition["property"],
    direction,
  });
}

export function readImageBindings(
  value: unknown,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  usedIds: ReadonlySet<string>,
  context: ValidationContext,
  requireDirection = true,
): readonly TemplateImageBinding[] {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "Template imageBindings must be an array");
    return Object.freeze([]);
  }

  const variableMap = new Map(variables.map((item) => [item.id, item]));
  const blockMap = new Map(blocks.map((item) => [item.id, item]));
  const ids = new Set(usedIds);
  const targets = new Set<string>();
  const result = value.map((candidate, index) => {
    const item = context.at(index);
    const definition = cloneImageBindingDefinition(candidate, item);
    const id = isRecord(candidate) && typeof candidate.id === "string" ? candidate.id : "";
    if (!id || ids.has(id)) item.at("id").fail("INVALID_FIELD", "Binding id must be unique");
    ids.add(id);
    if (variableMap.get(definition.variableId)?.type !== "image")
      item.at("variableId").fail("INVALID_FIELD", "Image binding requires an image variable");
    const block = blockMap.get(definition.blockId);
    if (!block) item.at("blockId").fail("MISSING_BLOCK_REFERENCE", "Target does not exist");
    else if (definition.property === "imageSource" && block.type !== "image")
      item.at("blockId").fail("INVALID_BLOCK_TYPE", "imageSource requires an image block");
    else if (definition.property === "fillImageSource") {
      const fill = block.fillId === null ? undefined : blockMap.get(block.fillId);
      if (block.type !== "graphic" || fill?.type !== "fill" || fill.kind !== "image")
        item.at("blockId").fail("INVALID_BLOCK_TYPE", "fillImageSource requires an image fill");
    }
    const target =
      definition.property === "fillImageSource" && block && block.fillId !== null
        ? `fill/${block.fillId}`
        : `image/${definition.blockId}`;
    if (targets.has(target))
      item.at("blockId").fail("INVALID_FIELD", "Physical image target is already bound");
    targets.add(target);
    const source = readSource(candidate, item.at("authoredSource"));
    const direction = readBindingDirection(
      isRecord(candidate) ? candidate.direction : undefined,
      item.at("direction"),
      requireDirection,
    );
    return Object.freeze({ id, ...definition, direction, authoredSource: source });
  });
  context.throwIfInvalid();
  return Object.freeze(result);
}

export function readVersionedImageBindings(
  payload: Record<string, unknown>,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  usedIds: ReadonlySet<string>,
  context: ValidationContext,
): readonly TemplateImageBinding[] {
  if (
    payload.schemaVersion !== 6 &&
    payload.schemaVersion !== 7 &&
    payload.schemaVersion !== 8 &&
    payload.schemaVersion !== EDITX_TEMPLATE_SCHEMA_VERSION
  )
    return Object.freeze([]);
  if (hasOwn(payload, "imageBindings"))
    return readImageBindings(
      payload.imageBindings,
      variables,
      blocks,
      usedIds,
      context.at("imageBindings"),
      payload.schemaVersion === EDITX_TEMPLATE_SCHEMA_VERSION,
    );
  context.at("imageBindings").fail("MISSING_FIELD", "Image bindings are required");
  return Object.freeze([]);
}

function readSource(value: unknown, context: ValidationContext): ImageSource {
  const source = isRecord(value) && hasOwn(value, "authoredSource") ? value.authoredSource : null;
  if (!isRecord(source)) {
    context.fail("INVALID_FIELD", "authoredSource must be an image source");
    return { type: "none" };
  }
  try {
    if (source.type === "none") return Object.freeze({ type: "none" });
    if (source.type === "url" && typeof source.url === "string")
      return Object.freeze(normalizeImageSource({ type: "url", url: source.url }));
    if (
      source.type === "asset" &&
      typeof source.sourceId === "string" &&
      typeof source.assetId === "string"
    )
      return Object.freeze(
        normalizeImageSource({ type: "asset", sourceId: source.sourceId, assetId: source.assetId }),
      );
  } catch {
    // Report through the document validation context.
  }
  context.fail("INVALID_FIELD", "authoredSource is invalid");
  return { type: "none" };
}
