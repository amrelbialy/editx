import { SetTemplateDataCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import {
  assertTargetCapability,
  isTargetValueValid,
  listBindableProperties,
  readTargetValue,
  resolvePropertyTarget,
} from "./property-binding-registry";
import { resolvePropertyUpdates } from "./property-binding-resolution";
import type {
  TemplateBindablePropertyInfo,
  TemplatePropertyBinding,
  TemplatePropertyBindingDefinition,
} from "./property-binding-types";
import {
  clonePropertyBinding,
  clonePropertyBindingDefinition,
} from "./property-binding-validation";
import type { TemplateBindingDirection } from "./template-binding-types";
import { readBindingDirection } from "./template-binding-validation";
import { TemplateVariableAPI } from "./template-variable-api";
import { TemplateError } from "./template-variable-types";

const variableTypes = {
  fillColor: "color",
  strokeColor: "color",
  opacity: "number",
  strokeWidth: "number",
  visible: "boolean",
} as const;

export class PropertyBindingAPI extends TemplateVariableAPI {
  listPropertyBindings(): readonly TemplatePropertyBinding[] {
    return Object.freeze(this.templateState().propertyBindings.map(clonePropertyBinding));
  }

  getPropertyBinding(id: string): TemplatePropertyBinding {
    const binding = this.templateState().propertyBindings.find((item) => item.id === id);
    if (!binding)
      throw new TemplateError("BINDING_NOT_FOUND", `Property binding ${id} was not found`);
    return clonePropertyBinding(binding);
  }

  getPropertyBindingForTarget(
    blockId: number,
    property: TemplatePropertyBinding["property"],
  ): TemplatePropertyBinding | null {
    const binding = this.templateState().propertyBindings.find(
      (item) => item.blockId === blockId && item.property === property,
    );
    return binding ? clonePropertyBinding(binding) : null;
  }

  listBindableProperties(blockId: number): readonly TemplateBindablePropertyInfo[] {
    this.templateState();
    const store = this.engine._getBlockStore();
    if (!store.get(blockId))
      throw new TemplateError("BLOCK_NOT_FOUND", `Block ${blockId} was not found`);
    return listBindableProperties(store, blockId);
  }

  createPropertyBinding(definition: TemplatePropertyBindingDefinition): string {
    const state = this.templateState();
    const validated = clonePropertyBindingDefinition(definition);
    const variable = this.findVariable(validated.variableId);
    if (variable.type !== variableTypes[validated.property])
      throw new TemplateError("INVALID_BINDING", "Variable type does not match property");
    const store = this.engine._getBlockStore();
    const block = store.get(validated.blockId);
    if (!block)
      throw new TemplateError("BLOCK_NOT_FOUND", `Block ${validated.blockId} was not found`);
    const target = resolvePropertyTarget(store, validated.blockId, validated.property);
    if (!target)
      throw new TemplateError("INVALID_BINDING", "Property is not bindable on this target");
    if (
      state.propertyBindings.some((binding) => {
        const existing = resolvePropertyTarget(store, binding.blockId, binding.property);
        return existing?.blockId === target.blockId && existing.key === target.key;
      })
    )
      throw new TemplateError("INVALID_BINDING", "Property target is already bound");
    assertTargetCapability(store, validated.blockId);
    const authoredValue = readTargetValue(store, target);
    if (!isTargetValueValid(validated.property, authoredValue))
      throw new TemplateError("INVALID_BINDING", `Invalid authored ${validated.property} value`);
    const resolved = variable.currentValue ?? authoredValue;
    if (!isTargetValueValid(validated.property, resolved))
      throw new TemplateError("INVALID_BINDING", `Invalid ${validated.property} value`);
    const binding = clonePropertyBinding({
      id: createDocumentId(),
      ...validated,
      direction: validated.direction ?? "one-way",
      authoredValue,
    } as TemplatePropertyBinding);
    const propertyBindings = Object.freeze([...state.propertyBindings, binding]);
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        {
          properties: state.properties,
          variables: state.variables,
          bindings: state.bindings,
          inlineTextBindings: state.inlineTextBindings,
          propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
        },
        [],
        resolvePropertyUpdates(store, [binding], state.variables),
      ),
    );
    return binding.id;
  }

  setPropertyBindingDirection(id: string, direction: TemplateBindingDirection): void {
    const state = this.templateState();
    const index = state.propertyBindings.findIndex((binding) => binding.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Property binding ${id} was not found`);
    const validated = readBindingDirection(direction);
    const binding = state.propertyBindings[index];
    if (
      validated === "two-way" &&
      binding.property !== "fillColor" &&
      binding.property !== "strokeColor"
    )
      throw new TemplateError(
        "INVALID_BINDING",
        "Two-way direction is supported only for color properties",
      );
    if (binding.direction === validated) return;
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        properties: state.properties,
        variables: state.variables,
        bindings: state.bindings,
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: Object.freeze(
          state.propertyBindings.map((item, itemIndex) =>
            itemIndex === index ? Object.freeze({ ...item, direction: validated }) : item,
          ),
        ),
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      }),
    );
  }

  removePropertyBinding(id: string): void {
    const state = this.templateState();
    const index = state.propertyBindings.findIndex((binding) => binding.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Property binding ${id} was not found`);
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        properties: state.properties,
        variables: state.variables,
        bindings: state.bindings,
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: Object.freeze([
          ...state.propertyBindings.slice(0, index),
          ...state.propertyBindings.slice(index + 1),
        ]),
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      }),
    );
  }
}
