import { SetTemplateDataCommand, SetTemplateVariablesCommand } from "./controller/commands";
import { samePersistedValue } from "./document-change-equality";
import { createDocumentId } from "./document-id";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { ValidationContext } from "./document-validation-context";
import { readTargetSource, validateImageBindingTarget } from "./image-binding-target";
import { InlineTextBindingAPI } from "./inline-text-binding-api";
import { resolveInlineTextSource } from "./inline-text-binding-resolution";
import { resolvePropertyUpdates } from "./property-binding-resolution";
import {
  TemplateError,
  type TemplateVariable,
  type TemplateVariableDefinition,
} from "./template-variable-types";
import {
  cloneVariable,
  cloneVariableDefinition,
  cloneVariableValue,
  createVariableSnapshot,
} from "./template-variable-validation";

export class TemplateVariableAPI extends InlineTextBindingAPI {
  listVariables(): readonly TemplateVariable[] {
    return Object.freeze(this.templateState().variables.map(cloneVariable));
  }

  getVariable(id: string): TemplateVariable {
    return cloneVariable(this.findVariable(id));
  }

  getVariableByKey(key: string): TemplateVariable | null {
    const variable = this.templateState().variables.find((candidate) => candidate.key === key);
    return variable ? cloneVariable(variable) : null;
  }

  createVariable(definition: TemplateVariableDefinition): string;
  createVariable(
    definition: TemplateVariableDefinition,
    currentValue: TemplateVariableDefinition["defaultValue"],
  ): string;
  createVariable(
    definition: TemplateVariableDefinition,
    ...current: [] | [TemplateVariableDefinition["defaultValue"]]
  ): string {
    const variables = this.templateState().variables;
    const validated = cloneVariableDefinition(definition);
    this.assertUniqueKey(validated.key, variables);
    const value = cloneVariableValue(
      current.length === 0 ? validated.defaultValue : current[0],
      validated,
      new ValidationContext().at("currentValue"),
    );
    const id = createDocumentId();
    this.engine.exec(
      new SetTemplateVariablesCommand(this.engine, [
        ...variables,
        createVariableSnapshot(validated, id, value),
      ]),
    );
    return id;
  }

  updateVariable(id: string, definition: TemplateVariableDefinition): void {
    const variables = this.templateState().variables;
    const index = this.variableIndex(id, variables);
    const current = variables[index];
    const validated = cloneVariableDefinition(definition);
    if (validated.type !== current.type) {
      const context = new ValidationContext();
      context.at("definition").at("type").fail("INVALID_FIELD", "Variable type is immutable");
      context.throwIfInvalid();
    }
    this.assertUniqueKey(validated.key, variables, id);
    const currentValue = cloneVariableValue(
      current.currentValue,
      validated,
      new ValidationContext().at("currentValue"),
    );
    this.engine.exec(
      new SetTemplateVariablesCommand(
        this.engine,
        variables.map((variable, variableIndex) =>
          variableIndex === index ? createVariableSnapshot(validated, id, currentValue) : variable,
        ),
      ),
    );
  }

  removeVariable(id: string): void {
    const state = this.templateState();
    const index = this.variableIndex(id, state.variables);
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        properties: state.properties,
        variables: Object.freeze([
          ...state.variables.slice(0, index),
          ...state.variables.slice(index + 1),
        ]),
        bindings: Object.freeze(state.bindings.filter((binding) => binding.variableId !== id)),
        inlineTextBindings: Object.freeze(
          state.inlineTextBindings.filter((binding) =>
            binding.source.every(
              (segment) => segment.kind !== "variable" || segment.variableId !== id,
            ),
          ),
        ),
        propertyBindings: Object.freeze(
          state.propertyBindings.filter((binding) => binding.variableId !== id),
        ),
        imageBindings: Object.freeze(
          state.imageBindings.filter((binding) => binding.variableId !== id),
        ),
        imagePlaceholders: state.imagePlaceholders,
      }),
    );
  }

  setVariableValue(id: string, value: TemplateVariableDefinition["defaultValue"]): void {
    const state = this.templateState();
    const index = this.variableIndex(id, state.variables);
    const currentValue = cloneVariableValue(
      value,
      state.variables[index],
      new ValidationContext().at("currentValue"),
    );
    const imageBindings = state.imageBindings.filter((binding) => binding.variableId === id);
    if (
      state.variables[index].type === "image" &&
      currentValue !== null &&
      imageBindings.length > 0 &&
      !samePersistedValue(state.variables[index].currentValue, currentValue)
    )
      throw new TemplateError(
        "IMAGE_READINESS_REQUIRED",
        "Use setImageVariableValue for a bound non-null image value",
        id,
      );
    const variables = state.variables.map((variable, variableIndex) =>
      variableIndex === index
        ? createVariableSnapshot(variable, variable.id, currentValue)
        : variable,
    );
    const wholeUpdates = state.bindings
      .filter((binding) => binding.variableId === id)
      .map((binding) => ({
        blockId: binding.blockId,
        text: typeof currentValue === "string" ? currentValue : "",
      }));
    const inlineUpdates = state.inlineTextBindings
      .filter((binding) =>
        binding.source.some((segment) => segment.kind === "variable" && segment.variableId === id),
      )
      .map((binding) => ({
        blockId: binding.blockId,
        runs: resolveInlineTextSource(binding.source, variables),
      }));
    const propertyBindings = state.propertyBindings.filter((binding) => binding.variableId === id);
    const propertyUpdates = resolvePropertyUpdates(
      this.engine._getBlockStore(),
      propertyBindings,
      variables,
    );
    const imageUpdates =
      state.variables[index].type === "image" && currentValue === null
        ? imageBindings
            .filter(
              (binding) =>
                !samePersistedValue(
                  readTargetSource(this.engine._getBlockStore(), binding),
                  binding.authoredSource,
                ),
            )
            .map((binding) => ({
              target: validateImageBindingTarget(this.engine._getBlockStore(), binding),
              source: binding.authoredSource,
            }))
        : [];
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        {
          properties: state.properties,
          variables: Object.freeze(variables),
          bindings: state.bindings,
          inlineTextBindings: state.inlineTextBindings,
          propertyBindings: state.propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
        },
        [...wholeUpdates, ...inlineUpdates],
        propertyUpdates,
        imageUpdates,
      ),
    );
  }

  protected templateState() {
    const state = getDocumentState(this.engine);
    if (state.properties.kind !== EDITX_TEMPLATE_KIND)
      throw new TemplateError("NOT_A_TEMPLATE", "The current document is not a template");
    return state;
  }

  protected findVariable(id: string): TemplateVariable {
    const variables = this.templateState().variables;
    return variables[this.variableIndex(id, variables)];
  }

  private variableIndex(id: string, variables: readonly TemplateVariable[]): number {
    const index = variables.findIndex((variable) => variable.id === id);
    if (index < 0)
      throw new TemplateError("VARIABLE_NOT_FOUND", `Template variable ${id} was not found`, id);
    return index;
  }

  private assertUniqueKey(
    key: string,
    variables: readonly TemplateVariable[],
    exceptId?: string,
  ): void {
    if (!variables.some((variable) => variable.key === key && variable.id !== exceptId)) return;
    const context = new ValidationContext();
    context.at("definition").at("key").fail("INVALID_FIELD", "Variable key must be unique");
    context.throwIfInvalid();
  }
}
