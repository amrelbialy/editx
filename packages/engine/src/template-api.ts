import type { TextRun } from "./block";
import { TEXT_RUNS } from "./block";
import { SetTemplateDataCommand, SetTemplateVariablesCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { ValidationContext } from "./document-validation-context";
import type { EngineCore } from "./engine-core";
import type { TemplateBinding, TemplateBindingDefinition } from "./template-binding-types";
import { cloneBinding, cloneBindingDefinition } from "./template-binding-validation";
import { captureStylePattern } from "./template-text-style-pattern";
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

  listBindings(): readonly TemplateBinding[] {
    return Object.freeze(this.#bindings().map(cloneBinding));
  }

  getBinding(id: string): TemplateBinding {
    const binding = this.#bindings().find((candidate) => candidate.id === id);
    if (!binding)
      throw new TemplateError("BINDING_NOT_FOUND", `Template binding ${id} was not found`);
    return cloneBinding(binding);
  }

  getBindingForBlock(blockId: number): TemplateBinding | null {
    const binding = this.#bindings().find((candidate) => candidate.blockId === blockId);
    return binding ? cloneBinding(binding) : null;
  }

  createBinding(definition: TemplateBindingDefinition): string {
    const validated = cloneBindingDefinition(definition);
    const variable = this.#find(validated.variableId);
    if (variable.type !== "text") {
      throw new TemplateError("INVALID_BINDING", "Text bindings require a text variable");
    }
    const block = this.engine._getBlockStore().get(validated.blockId);
    if (!block)
      throw new TemplateError("BLOCK_NOT_FOUND", `Block ${validated.blockId} was not found`);
    if (block.type !== "text")
      throw new TemplateError("INVALID_BINDING", "Text bindings require a text block");
    if (this.#bindings().some((binding) => binding.blockId === validated.blockId)) {
      throw new TemplateError("INVALID_BINDING", "The text block is already bound");
    }
    const id = createDocumentId();
    const state = getDocumentState(this.engine);
    const authoredRuns = block.properties[TEXT_RUNS];
    const stylePattern = captureStylePattern(
      Array.isArray(authoredRuns) ? (authoredRuns as TextRun[]) : [],
    );
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        {
          properties: state.properties,
          variables: state.variables,
          bindings: Object.freeze([
            ...state.bindings,
            Object.freeze({ id, ...validated, stylePattern }),
          ]),
        },
        [{ blockId: validated.blockId, text: variable.currentValue ?? "" }],
      ),
    );
    return id;
  }

  removeBinding(id: string): void {
    const state = getDocumentState(this.engine);
    const index = state.bindings.findIndex((binding) => binding.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Template binding ${id} was not found`);
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        properties: state.properties,
        variables: state.variables,
        bindings: Object.freeze([
          ...state.bindings.slice(0, index),
          ...state.bindings.slice(index + 1),
        ]),
      }),
    );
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
    const state = this.#templateState();
    const variables = state.variables;
    const index = this.#index(id, variables);
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        properties: state.properties,
        variables: Object.freeze([...variables.slice(0, index), ...variables.slice(index + 1)]),
        bindings: Object.freeze(state.bindings.filter((binding) => binding.variableId !== id)),
      }),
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
    const state = getDocumentState(this.engine);
    const nextVariables = variables.map((candidate, variableIndex) =>
      variableIndex === index
        ? createVariableSnapshot(candidate, candidate.id, currentValue)
        : candidate,
    );
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        {
          properties: state.properties,
          variables: Object.freeze(nextVariables),
          bindings: state.bindings,
        },
        state.bindings
          .filter((binding) => binding.variableId === id)
          .map((binding) => ({
            blockId: binding.blockId,
            text: typeof currentValue === "string" ? currentValue : "",
          })),
      ),
    );
  }

  #variables(): readonly TemplateVariable[] {
    return this.#templateState().variables;
  }

  #bindings(): readonly TemplateBinding[] {
    return this.#templateState().bindings;
  }

  #templateState() {
    const state = getDocumentState(this.engine);
    if (state.properties.kind !== EDITX_TEMPLATE_KIND) {
      throw new TemplateError("NOT_A_TEMPLATE", "The current document is not a template");
    }
    return state;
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
