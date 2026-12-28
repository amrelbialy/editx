import type { BlockData } from "./block";
import { hasOwn, isRecord, ValidationContext } from "./document-validation-context";
import type {
  ImagePlaceholder,
  ImagePlaceholderAcceptedMedia,
  ImagePlaceholderDefinition,
  ImagePlaceholderPermissions,
} from "./image-placeholder-types";

const IMAGE_MIME = /^image\/(?:[a-z0-9!#$&^_.+-]+|\*)$/i;

export function cloneImagePlaceholder(value: ImagePlaceholder): ImagePlaceholder {
  return Object.freeze({
    ...value,
    acceptedMedia: Object.freeze({
      ...value.acceptedMedia,
      mimeTypes: Object.freeze([...value.acceptedMedia.mimeTypes]),
    }),
    permissions: Object.freeze({ ...value.permissions }),
  });
}

export function readImagePlaceholderDefinition(
  value: unknown,
  context = new ValidationContext(),
): ImagePlaceholderDefinition {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Image placeholder must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid image placeholder");
  }
  if (typeof value.key !== "string" || value.key.length === 0)
    context.at("key").fail("INVALID_FIELD", "Placeholder key must be non-empty");
  if (!Number.isSafeInteger(value.blockId) || (value.blockId as number) < 0)
    context.at("blockId").fail("INVALID_FIELD", "Placeholder blockId is invalid");
  if (value.property !== "imageSource" && value.property !== "fillImageSource")
    context.at("property").fail("INVALID_FIELD", "Unsupported placeholder property");
  if (typeof value.required !== "boolean")
    context.at("required").fail("INVALID_FIELD", "Placeholder required must be boolean");
  const acceptedMedia = readAcceptedMedia(value.acceptedMedia, context.at("acceptedMedia"));
  const permissions = readPermissions(value.permissions, context.at("permissions"));
  context.throwIfInvalid();
  return Object.freeze({
    key: value.key as string,
    blockId: value.blockId as number,
    property: value.property as ImagePlaceholderDefinition["property"],
    required: value.required as boolean,
    acceptedMedia,
    permissions,
  });
}

export function readImagePlaceholders(
  value: unknown,
  blocks: readonly BlockData[],
  context: ValidationContext,
): readonly ImagePlaceholder[] {
  if (!Array.isArray(value)) {
    context.fail("INVALID_FIELD", "Template imagePlaceholders must be an array");
    return Object.freeze([]);
  }
  const blockMap = new Map(blocks.map((block) => [block.id, block]));
  const ids = new Set<string>();
  const keys = new Set<string>();
  const targets = new Set<string>();
  const result = value.map((candidate, index) => {
    const item = context.at(index);
    const definition = readImagePlaceholderDefinition(candidate, item);
    const id = isRecord(candidate) && typeof candidate.id === "string" ? candidate.id : "";
    if (!id || ids.has(id)) item.at("id").fail("INVALID_FIELD", "Placeholder id must be unique");
    if (keys.has(definition.key))
      item.at("key").fail("INVALID_FIELD", "Placeholder key must be unique");
    ids.add(id);
    keys.add(definition.key);
    validateTarget(definition, blockMap, item);
    const target = targetKey(definition, blockMap);
    if (targets.has(target))
      item.at("blockId").fail("INVALID_FIELD", "Physical placeholder target is already used");
    targets.add(target);
    return cloneImagePlaceholder({ id, ...definition });
  });
  context.throwIfInvalid();
  return Object.freeze(result);
}

function readAcceptedMedia(
  value: unknown,
  context: ValidationContext,
): ImagePlaceholderAcceptedMedia {
  if (!isRecord(value) || !Array.isArray(value.mimeTypes) || value.mimeTypes.length === 0) {
    context.fail("INVALID_FIELD", "acceptedMedia.mimeTypes must be a non-empty array");
    return Object.freeze({ mimeTypes: Object.freeze(["image/*"]) });
  }
  const mimeTypes = value.mimeTypes.filter(
    (mime): mime is string => typeof mime === "string" && IMAGE_MIME.test(mime),
  );
  if (mimeTypes.length !== value.mimeTypes.length)
    context.at("mimeTypes").fail("INVALID_FIELD", "Only image MIME types are accepted");
  for (const field of ["minPixelWidth", "minPixelHeight"] as const)
    if (
      hasOwn(value, field) &&
      (!Number.isSafeInteger(value[field]) || (value[field] as number) <= 0)
    )
      context.at(field).fail("INVALID_FIELD", `${field} must be a positive integer`);
  return Object.freeze({
    mimeTypes: Object.freeze([...mimeTypes]),
    ...(value.minPixelWidth === undefined ? {} : { minPixelWidth: value.minPixelWidth as number }),
    ...(value.minPixelHeight === undefined
      ? {}
      : { minPixelHeight: value.minPixelHeight as number }),
  });
}

function readPermissions(value: unknown, context: ValidationContext): ImagePlaceholderPermissions {
  if (!isRecord(value) || typeof value.replace !== "boolean" || typeof value.crop !== "boolean") {
    context.fail("INVALID_FIELD", "Placeholder permissions require replace and crop booleans");
    return Object.freeze({ replace: false, crop: false });
  }
  return Object.freeze({ replace: value.replace, crop: value.crop });
}

function validateTarget(
  definition: ImagePlaceholderDefinition,
  blocks: ReadonlyMap<number, BlockData>,
  context: ValidationContext,
): void {
  const block = blocks.get(definition.blockId);
  if (!block) context.at("blockId").fail("MISSING_BLOCK_REFERENCE", "Target does not exist");
  else if (definition.property === "imageSource" && block.type !== "image")
    context.at("blockId").fail("INVALID_BLOCK_TYPE", "imageSource requires an image block");
  else if (definition.property === "fillImageSource") {
    const fill = block.fillId === null ? undefined : blocks.get(block.fillId);
    if (block.type !== "graphic" || fill?.type !== "fill" || fill.kind !== "image")
      context.at("blockId").fail("INVALID_BLOCK_TYPE", "fillImageSource requires an image fill");
  }
}

function targetKey(
  definition: ImagePlaceholderDefinition,
  blocks: ReadonlyMap<number, BlockData>,
): string {
  const block = blocks.get(definition.blockId);
  return definition.property === "fillImageSource"
    ? `fill/${block?.fillId ?? "missing"}`
    : `image/${definition.blockId}`;
}
