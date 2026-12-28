import type { TextRun } from "./block";
import { TEXT_RUNS } from "./block";
import { SetTemplateDataCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import { getDocumentState } from "./document-state";
import { readTargetSource, resolveImageBindingTarget } from "./image-binding-target";
import { ImagePlaceholderAPI } from "./image-placeholder-api";
import { cloneImagePlaceholder } from "./image-placeholder-validation";
import type {
  TemplateBinding,
  TemplateBindingDefinition,
  TemplateTextBindingDirection,
} from "./template-binding-types";
import {
  cloneBinding,
  cloneBindingDefinition,
  readBindingDirection,
} from "./template-binding-validation";
import { applyTemplateData } from "./template-data-apply";
import type {
  ApplyDataMode,
  ApplyDataResult,
  TemplateDataRecord,
  TemplatePreflightReport,
} from "./template-data-types";
import { captureStylePattern } from "./template-text-style-pattern";
import { TemplateError } from "./template-variable-types";

export class TemplateAPI extends ImagePlaceholderAPI {
  async applyData(
    record: TemplateDataRecord,
    options: { readonly mode?: ApplyDataMode } = {},
  ): Promise<ApplyDataResult> {
    return applyTemplateData(this.engine, this.templateState(), record, options.mode ?? "partial");
  }

  getPreflightReport(): TemplatePreflightReport {
    const unresolvedRequiredVariables = this.listUnresolvedRequiredVariables();
    const state = this.templateState();
    const store = this.engine._getBlockStore();
    const unresolvedImagePlaceholders = Object.freeze(
      state.imagePlaceholders
        .filter((placeholder) => {
          if (!placeholder.required) return false;
          const placeholderTarget = resolveImageBindingTarget(store, placeholder);
          const binding = state.imageBindings.find((item) => {
            const target = resolveImageBindingTarget(store, item);
            return (
              target.targetId === placeholderTarget.targetId &&
              target.fill === placeholderTarget.fill
            );
          });
          if (binding) {
            const variable = state.variables.find((item) => item.id === binding.variableId);
            return variable?.type !== "image" || variable.currentValue === null;
          }
          return readTargetSource(store, placeholder).type === "none";
        })
        .map(cloneImagePlaceholder),
    );
    const errors = Object.freeze([
      ...unresolvedRequiredVariables.map(({ variable }) =>
        Object.freeze({
          key: variable.key,
          code: "REQUIRED_VALUE" as const,
          message: "Required variable is null",
        }),
      ),
      ...unresolvedImagePlaceholders.map((placeholder) =>
        Object.freeze({
          key: placeholder.key,
          code: "REQUIRED_VALUE" as const,
          message: "Required image placeholder is unfilled",
        }),
      ),
    ]);
    return Object.freeze({
      ready: errors.length === 0,
      errors,
      unresolvedRequiredVariables,
      unresolvedImagePlaceholders,
    });
  }

  listBindings(): readonly TemplateBinding[] {
    return Object.freeze(this.templateState().bindings.map(cloneBinding));
  }

  getBinding(id: string): TemplateBinding {
    const binding = this.templateState().bindings.find((candidate) => candidate.id === id);
    if (!binding)
      throw new TemplateError("BINDING_NOT_FOUND", `Template binding ${id} was not found`);
    return cloneBinding(binding);
  }

  getBindingForBlock(blockId: number): TemplateBinding | null {
    const binding = this.templateState().bindings.find(
      (candidate) => candidate.blockId === blockId,
    );
    return binding ? cloneBinding(binding) : null;
  }

  createBinding(definition: TemplateBindingDefinition): string {
    const state = this.templateState();
    const validated = cloneBindingDefinition(definition);
    const variable = this.findVariable(validated.variableId);
    if (variable.type !== "text")
      throw new TemplateError("INVALID_BINDING", "Text bindings require a text variable");
    const block = this.engine._getBlockStore().get(validated.blockId);
    if (!block)
      throw new TemplateError("BLOCK_NOT_FOUND", `Block ${validated.blockId} was not found`);
    if (block.type !== "text")
      throw new TemplateError("INVALID_BINDING", "Text bindings require a text block");
    if (
      state.bindings.some((binding) => binding.blockId === validated.blockId) ||
      state.inlineTextBindings.some((binding) => binding.blockId === validated.blockId)
    )
      throw new TemplateError("INVALID_BINDING", "The text block is already bound");
    const id = createDocumentId();
    const value = block.properties[TEXT_RUNS];
    const stylePattern = captureStylePattern(Array.isArray(value) ? (value as TextRun[]) : []);
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        {
          properties: state.properties,
          variables: state.variables,
          bindings: Object.freeze([
            ...state.bindings,
            Object.freeze({
              id,
              ...validated,
              direction: validated.direction ?? "one-way",
              stylePattern,
            }),
          ]),
          inlineTextBindings: state.inlineTextBindings,
          propertyBindings: state.propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
        },
        [{ blockId: validated.blockId, text: variable.currentValue ?? "" }],
      ),
    );
    return id;
  }

  setBindingDirection(id: string, direction: TemplateTextBindingDirection): void {
    const state = this.templateState();
    const index = state.bindings.findIndex((binding) => binding.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Template binding ${id} was not found`);
    const validated = readBindingDirection(direction);
    if (state.bindings[index].direction === validated) return;
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        properties: state.properties,
        variables: state.variables,
        bindings: Object.freeze(
          state.bindings.map((binding, bindingIndex) =>
            bindingIndex === index ? Object.freeze({ ...binding, direction: validated }) : binding,
          ),
        ),
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: state.propertyBindings,
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      }),
    );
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
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: state.propertyBindings,
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      }),
    );
  }
}
