import type { PropertyValue } from "./block";
import type { BlockStore } from "./block/block-store";
import { samePersistedValue } from "./document-change-equality";
import { isTargetValueValid, resolvePropertyTarget } from "./property-binding-registry";
import type { TemplatePropertyBinding } from "./property-binding-types";
import type { TemplateVariable } from "./template-variable-types";
import { TemplateError } from "./template-variable-types";

export interface BoundPropertyUpdate {
  readonly blockId: number;
  readonly key: string;
  readonly value: PropertyValue;
}

export function resolvePropertyUpdates(
  store: BlockStore,
  bindings: readonly TemplatePropertyBinding[],
  variables: readonly TemplateVariable[],
): readonly BoundPropertyUpdate[] {
  const variableMap = new Map(variables.map((variable) => [variable.id, variable]));
  return bindings.map((binding) => {
    const variable = variableMap.get(binding.variableId);
    const target = resolvePropertyTarget(store, binding.blockId, binding.property);
    if (!variable || !target)
      throw new TemplateError("INVALID_BINDING", "Property binding target is no longer valid");
    const value = (variable.currentValue ?? binding.authoredValue) as PropertyValue;
    if (!isTargetValueValid(binding.property, value))
      throw new TemplateError("INVALID_BINDING", `Invalid ${binding.property} value`);
    return { ...target, value };
  });
}

export function propertyValuesEqual(left: unknown, right: unknown): boolean {
  return samePersistedValue(left, right);
}
