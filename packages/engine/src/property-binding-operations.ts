import type { PropertyValue } from "./block";
import { assertPropertyMutation } from "./block/block-mutation-capabilities";
import { SetTemplateDataCommand } from "./controller/commands";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { ValidationContext } from "./document-validation-context";
import type { EngineCore } from "./engine-core";
import { resolveImageBindingTarget } from "./image-binding-target";
import { assertTargetCapability, resolvePropertyTarget } from "./property-binding-registry";
import { propertyValuesEqual, resolvePropertyUpdates } from "./property-binding-resolution";
import { TemplateError } from "./template-variable-types";
import { cloneVariableValue, createVariableSnapshot } from "./template-variable-validation";

export function assertUnboundPropertyMutation(
  engine: EngineCore,
  blockId: number,
  key: string,
  value: PropertyValue,
): boolean {
  const prepared = prepareBoundPropertyMutation(engine, blockId, key, value);
  if (!prepared.handled) return false;
  if (prepared.command) engine.exec(prepared.command);
  return true;
}

export interface PreparedBoundPropertyMutation {
  readonly handled: boolean;
  readonly command?: SetTemplateDataCommand;
}

export function prepareBoundPropertyMutation(
  engine: EngineCore,
  blockId: number,
  key: string,
  value: PropertyValue,
): PreparedBoundPropertyMutation {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return { handled: false };
  const store = engine._getBlockStore();
  const binding = state.propertyBindings.find((candidate) => {
    const target = resolvePropertyTarget(store, candidate.blockId, candidate.property);
    return target?.blockId === blockId && target.key === key;
  });
  if (!binding) return { handled: false };
  if (propertyValuesEqual(store.getProperty(blockId, key), value)) return { handled: true };
  if (binding.direction === "two-way") {
    const variable = state.variables.find((candidate) => candidate.id === binding.variableId);
    if (!variable || variable.type !== "color")
      throw new TemplateError("INVALID_BINDING", "Two-way color binding variable is invalid");
    const currentValue = cloneVariableValue(
      value,
      variable,
      new ValidationContext().at("currentValue"),
    );
    const variables = state.variables.map((candidate) =>
      candidate.id === variable.id
        ? createVariableSnapshot(candidate, candidate.id, currentValue)
        : candidate,
    );
    const related = state.propertyBindings.filter(
      (candidate) => candidate.variableId === variable.id,
    );
    const updates = resolvePropertyUpdates(store, related, variables);
    for (const candidate of related) assertTargetCapability(store, candidate.blockId);
    for (const update of updates)
      assertPropertyMutation(store, update.blockId, update.key, update.value);
    return {
      handled: true,
      command: new SetTemplateDataCommand(
        engine,
        {
          properties: state.properties,
          variables: Object.freeze(variables),
          bindings: state.bindings,
          inlineTextBindings: state.inlineTextBindings,
          propertyBindings: state.propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
        },
        [],
        updates,
      ),
    };
  }
  throw new TemplateError(
    "BOUND_PROPERTY",
    `Bound property ${binding.property} on block ${binding.blockId} cannot be edited directly`,
  );
}

export function assertFillReplacementAllowed(engine: EngineCore, blockId: number): void {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return;
  const store = engine._getBlockStore();
  const fillId = store.get(blockId)?.fillId;
  if (fillId === null || fillId === undefined) return;
  const propertyBinding = state.propertyBindings.find((binding) => {
    if (binding.property !== "fillColor") return false;
    return resolvePropertyTarget(store, binding.blockId, binding.property)?.blockId === fillId;
  });
  const imageBinding = state.imageBindings.find((binding) => {
    if (binding.property !== "fillImageSource") return false;
    try {
      return resolveImageBindingTarget(store, binding).targetId === fillId;
    } catch {
      return false;
    }
  });
  const imagePlaceholder = state.imagePlaceholders.find((placeholder) => {
    if (placeholder.property !== "fillImageSource") return false;
    try {
      return resolveImageBindingTarget(store, placeholder).targetId === fillId;
    } catch {
      return false;
    }
  });
  if (propertyBinding || imageBinding || imagePlaceholder)
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Template fill on block ${propertyBinding?.blockId ?? imageBinding?.blockId ?? imagePlaceholder?.blockId} prevents fill replacement`,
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
  const imageBinding = state.imageBindings.find((candidate) => {
    if (candidate.property !== "fillImageSource") return false;
    try {
      return resolveImageBindingTarget(store, candidate).targetId === blockId;
    } catch {
      return false;
    }
  });
  const imagePlaceholder = state.imagePlaceholders.find((candidate) => {
    if (candidate.property !== "fillImageSource") return false;
    try {
      return resolveImageBindingTarget(store, candidate).targetId === blockId;
    } catch {
      return false;
    }
  });
  if (imagePlaceholder)
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Fill ${blockId} is targeted by placeholder ${imagePlaceholder.key}`,
    );
  if (imageBinding)
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Fill ${blockId} is targeted by a bound image source on block ${imageBinding.blockId}`,
    );
  if (binding)
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Fill ${blockId} is targeted by bound ${binding.property} on block ${binding.blockId}`,
    );
}

export function assertBoundTargetsOutsideDestroyedTree(
  engine: EngineCore,
  blockIds: ReadonlySet<number>,
): void {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return;
  const store = engine._getBlockStore();
  const propertyBinding = state.propertyBindings.find((binding) => {
    if (blockIds.has(binding.blockId)) return false;
    const target = resolvePropertyTarget(store, binding.blockId, binding.property);
    return target !== null && blockIds.has(target.blockId);
  });
  const imageBinding = state.imageBindings.find((binding) => {
    if (blockIds.has(binding.blockId)) return false;
    try {
      return blockIds.has(resolveImageBindingTarget(store, binding).targetId);
    } catch {
      return false;
    }
  });
  const imagePlaceholder = state.imagePlaceholders.find((placeholder) => {
    if (blockIds.has(placeholder.blockId)) return false;
    try {
      return blockIds.has(resolveImageBindingTarget(store, placeholder).targetId);
    } catch {
      return false;
    }
  });
  const binding = propertyBinding ?? imageBinding ?? imagePlaceholder;
  if (binding)
    throw new TemplateError(
      "BOUND_PROPERTY",
      `Bound target on block ${binding.blockId} cannot be destroyed through another owner`,
    );
}
