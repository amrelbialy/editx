import type { ImageSource } from "./block";
import { assertCapability } from "./block/block-capabilities";
import type { BlockStore } from "./block/block-store";
import { readImageSource } from "./block/image-source";
import type { TemplateImageBindingDefinition } from "./image-binding-types";
import { TemplateError } from "./template-variable-types";

export interface ResolvedImageBindingTarget {
  readonly ownerId: number;
  readonly targetId: number;
  readonly fill: boolean;
}

export function resolveImageBindingTarget(
  store: BlockStore,
  definition: Pick<TemplateImageBindingDefinition, "blockId" | "property">,
): ResolvedImageBindingTarget {
  const owner = store.get(definition.blockId);
  if (!owner)
    throw new TemplateError("BLOCK_NOT_FOUND", `Block ${definition.blockId} was not found`);
  if (definition.property === "imageSource") {
    if (owner.type !== "image")
      throw new TemplateError("INVALID_BINDING", "imageSource requires an image block");
    return { ownerId: owner.id, targetId: owner.id, fill: false };
  }
  const fill = owner.fillId === null ? null : store.get(owner.fillId);
  if (owner.type !== "graphic" || !fill || fill.type !== "fill" || fill.kind !== "image")
    throw new TemplateError("INVALID_BINDING", "fillImageSource requires a current image fill");
  return { ownerId: owner.id, targetId: fill.id, fill: true };
}

export function validateImageBindingTarget(
  store: BlockStore,
  definition: Pick<TemplateImageBindingDefinition, "blockId" | "property">,
): ResolvedImageBindingTarget {
  const target = resolveImageBindingTarget(store, definition);
  assertCapability(store, target.targetId, "contentReplaceable");
  return target;
}

export function readTargetSource(
  store: BlockStore,
  definition: Pick<TemplateImageBindingDefinition, "blockId" | "property">,
): ImageSource {
  const target = resolveImageBindingTarget(store, definition);
  return readImageSource(store, target.targetId, target.fill);
}
