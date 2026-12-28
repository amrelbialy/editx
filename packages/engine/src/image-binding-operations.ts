import type { ImageSource, PropertyValue } from "./block";
import { imageSourceKeys, normalizeImageSource, readImageSource } from "./block/image-source";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import type { EngineCore } from "./engine-core";
import { resolveImageBindingTarget } from "./image-binding-target";
import { ImagePlaceholderError } from "./image-placeholder-types";
import { TemplateError } from "./template-variable-types";

export function assertUnboundImageSourceChange(
  engine: EngineCore,
  targetId: number,
  source: ImageSource,
  fill: boolean,
): void {
  const binding = bindingForTargetId(engine, targetId, fill);
  const placeholder = placeholderForTargetId(engine, targetId, fill);
  if (!binding && !placeholder) return;
  if (
    JSON.stringify(readImageSource(engine._getBlockStore(), targetId, fill)) ===
    JSON.stringify(normalizeImageSource(source))
  )
    return;
  if (placeholder)
    throw new ImagePlaceholderError(
      "REPLACEMENT_NOT_ALLOWED",
      `Placeholder ${placeholder.key} must be replaced through replaceImagePlaceholder`,
      placeholder.key,
    );
  throw boundError(binding!.blockId);
}

export function assertUnboundImageProperty(
  engine: EngineCore,
  targetId: number,
  key: string,
  value: PropertyValue,
): void {
  for (const fill of [false, true]) {
    if (!Object.values(imageSourceKeys(fill)).includes(key)) continue;
    const binding = bindingForTargetId(engine, targetId, fill);
    const placeholder = placeholderForTargetId(engine, targetId, fill);
    if ((!binding && !placeholder) || engine._getBlockStore().getProperty(targetId, key) === value)
      return;
    if (placeholder)
      throw new ImagePlaceholderError(
        "REPLACEMENT_NOT_ALLOWED",
        `Placeholder ${placeholder.key} must be replaced through replaceImagePlaceholder`,
        placeholder.key,
      );
    throw boundError(binding!.blockId);
  }
}

function bindingForTargetId(engine: EngineCore, targetId: number, fill: boolean) {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return undefined;
  return state.imageBindings.find((binding) => {
    if ((binding.property === "fillImageSource") !== fill) return false;
    try {
      return resolveImageBindingTarget(engine._getBlockStore(), binding).targetId === targetId;
    } catch {
      return false;
    }
  });
}

function placeholderForTargetId(engine: EngineCore, targetId: number, fill: boolean) {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return undefined;
  return state.imagePlaceholders.find((placeholder) => {
    if ((placeholder.property === "fillImageSource") !== fill) return false;
    try {
      return resolveImageBindingTarget(engine._getBlockStore(), placeholder).targetId === targetId;
    } catch {
      return false;
    }
  });
}

function boundError(blockId: number): TemplateError {
  return new TemplateError(
    "BOUND_PROPERTY",
    `Bound image source on block ${blockId} cannot be edited directly`,
  );
}
