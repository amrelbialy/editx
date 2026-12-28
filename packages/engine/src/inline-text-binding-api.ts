import { SetTemplateDataCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import type { EngineCore } from "./engine-core";
import { resolveInlineTextSource } from "./inline-text-binding-resolution";
import type {
  TemplateInlineTextBinding,
  TemplateInlineTextBindingDefinition,
  TemplateInlineTextSource,
  TemplateVariableSourceLocation,
  UnresolvedRequiredVariable,
} from "./inline-text-binding-types";
import {
  cloneInlineTextBinding,
  cloneInlineTextDefinition,
  cloneInlineTextSource,
} from "./inline-text-binding-validation";
import { TemplateError } from "./template-variable-types";
import { cloneVariable } from "./template-variable-validation";

export class InlineTextBindingAPI {
  constructor(protected readonly engine: EngineCore) {}

  listInlineTextBindings(): readonly TemplateInlineTextBinding[] {
    return Object.freeze(this.#state().inlineTextBindings.map(cloneInlineTextBinding));
  }

  getInlineTextBinding(id: string): TemplateInlineTextBinding {
    const binding = this.#state().inlineTextBindings.find((candidate) => candidate.id === id);
    if (!binding)
      throw new TemplateError("BINDING_NOT_FOUND", `Inline text binding ${id} was not found`);
    return cloneInlineTextBinding(binding);
  }

  getInlineTextBindingForBlock(blockId: number): TemplateInlineTextBinding | null {
    const binding = this.#state().inlineTextBindings.find(
      (candidate) => candidate.blockId === blockId,
    );
    return binding ? cloneInlineTextBinding(binding) : null;
  }

  createInlineTextBinding(definition: TemplateInlineTextBindingDefinition): string {
    const state = this.#state();
    const validated = cloneInlineTextDefinition(definition, state.variables);
    const block = this.engine._getBlockStore().get(validated.blockId);
    if (!block)
      throw new TemplateError("BLOCK_NOT_FOUND", `Block ${validated.blockId} was not found`);
    if (block.type !== "text")
      throw new TemplateError("INVALID_BINDING", "Inline text bindings require a text block");
    if (
      state.bindings.some((binding) => binding.blockId === validated.blockId) ||
      state.inlineTextBindings.some((binding) => binding.blockId === validated.blockId)
    ) {
      throw new TemplateError("INVALID_BINDING", "The text block is already bound");
    }
    const id = createDocumentId();
    const binding = Object.freeze({ id, ...validated });
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        {
          properties: state.properties,
          variables: state.variables,
          bindings: state.bindings,
          inlineTextBindings: Object.freeze([...state.inlineTextBindings, binding]),
          propertyBindings: state.propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
        },
        [
          {
            blockId: validated.blockId,
            runs: resolveInlineTextSource(validated.source, state.variables),
          },
        ],
      ),
    );
    return id;
  }

  setInlineTextBindingSource(id: string, source: TemplateInlineTextSource): void {
    const state = this.#state();
    const index = state.inlineTextBindings.findIndex((binding) => binding.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Inline text binding ${id} was not found`);
    const validated = cloneInlineTextSource(source, state.variables);
    const current = state.inlineTextBindings[index];
    const binding = Object.freeze({ ...current, source: validated });
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        {
          properties: state.properties,
          variables: state.variables,
          bindings: state.bindings,
          inlineTextBindings: Object.freeze(
            state.inlineTextBindings.map((candidate, candidateIndex) =>
              candidateIndex === index ? binding : candidate,
            ),
          ),
          propertyBindings: state.propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
        },
        [
          {
            blockId: current.blockId,
            runs: resolveInlineTextSource(validated, state.variables),
          },
        ],
      ),
    );
  }

  removeInlineTextBinding(id: string): void {
    const state = this.#state();
    const index = state.inlineTextBindings.findIndex((binding) => binding.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Inline text binding ${id} was not found`);
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        properties: state.properties,
        variables: state.variables,
        bindings: state.bindings,
        inlineTextBindings: Object.freeze([
          ...state.inlineTextBindings.slice(0, index),
          ...state.inlineTextBindings.slice(index + 1),
        ]),
        propertyBindings: state.propertyBindings,
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      }),
    );
  }

  listUnresolvedRequiredVariables(): readonly UnresolvedRequiredVariable[] {
    const state = this.#state();
    return Object.freeze(
      state.variables
        .filter((variable) => variable.required && variable.currentValue === null)
        .map((variable) =>
          Object.freeze({
            variable: cloneVariable(variable),
            locations: this.#locations(variable.id),
          }),
        ),
    );
  }

  #locations(variableId: string): readonly TemplateVariableSourceLocation[] {
    const state = this.#state();
    const locations: TemplateVariableSourceLocation[] = state.bindings
      .filter((binding) => binding.variableId === variableId)
      .map((binding) =>
        Object.freeze({
          kind: "binding" as const,
          bindingId: binding.id,
          blockId: binding.blockId,
        }),
      );
    for (const binding of state.inlineTextBindings) {
      binding.source.forEach((segment, segmentIndex) => {
        if (segment.kind === "variable" && segment.variableId === variableId) {
          locations.push(
            Object.freeze({
              kind: "inline-text-binding",
              bindingId: binding.id,
              blockId: binding.blockId,
              segmentIndex,
            }),
          );
        }
      });
    }
    for (const binding of state.imageBindings) {
      if (binding.variableId === variableId) {
        locations.push(
          Object.freeze({
            kind: "image-binding",
            bindingId: binding.id,
            blockId: binding.blockId,
            property: binding.property,
          }),
        );
      }
    }
    for (const binding of state.propertyBindings) {
      if (binding.variableId === variableId) {
        locations.push(
          Object.freeze({
            kind: "property-binding",
            bindingId: binding.id,
            blockId: binding.blockId,
            property: binding.property,
          }),
        );
      }
    }
    return Object.freeze(locations);
  }

  #state() {
    const state = getDocumentState(this.engine);
    if (state.properties.kind !== EDITX_TEMPLATE_KIND)
      throw new TemplateError("NOT_A_TEMPLATE", "The current document is not a template");
    return state;
  }
}
