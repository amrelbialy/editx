import type { PropertyValue } from "./block";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import type { EngineCore } from "./engine-core";
import { resolvePropertyTarget } from "./property-binding-registry";
import { propertyValuesEqual } from "./property-binding-resolution";
import { TemplateError } from "./template-variable-types";

export function assertUnboundPropertyMutation(
  engine: EngineCore,
  blockId: number,
  key: string,
  value: PropertyValue,
): boolean {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return false;
  const store = engine._getBlockStore();
  const binding = state.propertyBindings.find((candidate) => {
    const target = resolvePropertyTarget(store, candidate.blockId, candidate.property);
    return target?.blockId === blockId && target.key === key;
  });
  if (!binding) return false;
  if (propertyValuesEqual(store.getProperty(blockId, key), value)) return true;
  throw new TemplateError(
    "BOUND_PROPERTY",
    `Bound property ${binding.property} on block ${binding.blockId} cannot be edited directly`,
  );
}

export function assertFillReplacementAllowed(engine: EngineCore, blockId: number): void {
  const state = getDocumentState(engine);
  if (
    state.properties.kind === EDITX_TEMPLATE_KIND &&
    (state.propertyBindings.some(
      (binding) => binding.blockId === blockId && binding.property === "fillColor",
    ) ||
      state.imageBindings.some(
        (binding) => binding.blockId === blockId && binding.property === "fillImageSource",
      ))
  )
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Bound fillColor on block ${blockId} prevents fill replacement`,
    );
}

export function assertSubBlockDestructionAllowed(engine: EngineCore, blockId: number): void {
  const state = getDocumentState(engine);
  const store = engine._getBlockStore();
  if (state.properties.kind !== EDITX_TEMPLATE_KIND || store.get(blockId)?.type !== "fill") return;
  const binding = state.propertyBindings.find((candidate) => {
    const target = resolvePropertyTarget(store, candidate.blockId, candidate.property);
    return target?.blockId === blockId;
  });
  const imageOwner = store.getAllBlockIds().find((id) => store.get(id)?.fillId === blockId);
  if (
    imageOwner !== undefined &&
    state.imageBindings.some(
      (candidate) => candidate.blockId === imageOwner && candidate.property === "fillImageSource",
    )
  )
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Fill ${blockId} is targeted by a bound image source on block ${imageOwner}`,
    );
  if (binding)
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Fill ${blockId} is targeted by bound ${binding.property} on block ${binding.blockId}`,
    );
}
