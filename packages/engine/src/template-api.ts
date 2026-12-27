import { SetTemplateVariablesCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { ValidationContext } from "./document-validation-context";
import type { EngineCore } from "./engine-core";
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

export class TemplateAPI {
  constructor(private readonly engine: EngineCore) {}

  listVariables(): readonly TemplateVariable[] {
    return Object.freeze(this.#variables().map(cloneVariable));
  }

  getVariable(id: string): TemplateVariable {
    return cloneVariable(this.#find(id));
  }

  getVariableByKey(key: string): TemplateVariable | null {
    const variable = this.#variables().find((candidate) => candidate.key === key);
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
    const variables = this.#variables();
    const validated = cloneVariableDefinition(definition);
    this.#assertUniqueKey(validated.key, variables);
    const value =
      current.length === 0
        ? cloneVariableValue(
            validated.defaultValue,
            validated,
            new ValidationContext().at("currentValue"),
          )
        : cloneVariableValue(current[0], validated, new ValidationContext().at("currentValue"));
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
    const variables = this.#variables();
    const index = this.#index(id, variables);
    const current = variables[index];
    const validated = cloneVariableDefinition(definition);
    if (validated.type !== current.type) {
      const context = new ValidationContext();
      context.at("definition").at("type").fail("INVALID_FIELD", "Variable type is immutable");
      context.throwIfInvalid();
    }
    this.#assertUniqueKey(validated.key, variables, id);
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
    const variables = this.#variables();
    const index = this.#index(id, variables);
    this.engine.exec(
      new SetTemplateVariablesCommand(this.engine, [
        ...variables.slice(0, index),
        ...variables.slice(index + 1),
      ]),
    );
  }

  setVariableValue(id: string, value: TemplateVariableDefinition["defaultValue"]): void {
    const variables = this.#variables();
    const index = this.#index(id, variables);
    const variable = variables[index];
    const currentValue = cloneVariableValue(
      value,
      variable,
      new ValidationContext().at("currentValue"),
    );
    this.engine.exec(
      new SetTemplateVariablesCommand(
        this.engine,
        variables.map((candidate, variableIndex) =>
          variableIndex === index
            ? createVariableSnapshot(candidate, candidate.id, currentValue)
            : candidate,
        ),
      ),
    );
  }

  #variables(): readonly TemplateVariable[] {
    const state = getDocumentState(this.engine);
    if (state.properties.kind !== EDITX_TEMPLATE_KIND) {
      throw new TemplateError("NOT_A_TEMPLATE", "The current document is not a template");
    }
    return state.variables;
  }

  #find(id: string): TemplateVariable {
    const variables = this.#variables();
    return variables[this.#index(id, variables)];
  }

  #index(id: string, variables: readonly TemplateVariable[]): number {
    const index = variables.findIndex((variable) => variable.id === id);
    if (index < 0) {
      throw new TemplateError("VARIABLE_NOT_FOUND", `Template variable ${id} was not found`, id);
    }
    return index;
  }

  #assertUniqueKey(key: string, variables: readonly TemplateVariable[], exceptId?: string): void {
    if (!variables.some((variable) => variable.key === key && variable.id !== exceptId)) return;
    const context = new ValidationContext();
    context.at("definition").at("key").fail("INVALID_FIELD", "Variable key must be unique");
    context.throwIfInvalid();
  }
}
