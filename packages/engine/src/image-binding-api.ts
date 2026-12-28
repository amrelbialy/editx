import type { ImageSource } from "./block";
import { SetTemplateDataCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import { ValidationContext } from "./document-validation-context";
import type { ImageAssetReference } from "./image-asset";
import { assertImageSourceReady } from "./image-binding-readiness";
import {
  type ResolvedImageBindingTarget,
  readTargetSource,
  resolveImageBindingTarget,
  validateImageBindingTarget,
} from "./image-binding-target";
import type { TemplateImageBinding, TemplateImageBindingDefinition } from "./image-binding-types";
import { cloneImageBinding, cloneImageBindingDefinition } from "./image-binding-validation";
import { PropertyBindingAPI } from "./property-binding-api";
import type { TemplateBindingDirection } from "./template-binding-types";
import { readBindingDirection } from "./template-binding-validation";
import { TemplateError } from "./template-variable-types";
import { cloneVariableValue, createVariableSnapshot } from "./template-variable-validation";
import { replaceTwoWayBoundImage } from "./two-way-image-binding";

export class ImageBindingAPI extends PropertyBindingAPI {
  listImageBindings(): readonly TemplateImageBinding[] {
    return Object.freeze(this.templateState().imageBindings.map(cloneImageBinding));
  }

  getImageBinding(id: string): TemplateImageBinding {
    const binding = this.templateState().imageBindings.find((item) => item.id === id);
    if (!binding) throw new TemplateError("BINDING_NOT_FOUND", `Image binding ${id} was not found`);
    return cloneImageBinding(binding);
  }

  getImageBindingForTarget(
    blockId: number,
    property: TemplateImageBinding["property"],
  ): TemplateImageBinding | null {
    const binding = this.templateState().imageBindings.find(
      (item) => item.blockId === blockId && item.property === property,
    );
    return binding ? cloneImageBinding(binding) : null;
  }

  async replaceBoundImage(bindingId: string, reference: ImageAssetReference | null): Promise<void> {
    return replaceTwoWayBoundImage(this.engine, this.templateState(), bindingId, reference);
  }

  async createImageBinding(definition: TemplateImageBindingDefinition): Promise<string> {
    const state = this.templateState();
    const validated = cloneImageBindingDefinition(definition);
    const variable = this.findVariable(validated.variableId);
    if (variable.type !== "image")
      throw new TemplateError("INVALID_BINDING", "Image bindings require an image variable");
    const store = this.engine._getBlockStore();
    const target = validateImageBindingTarget(store, validated);
    if (
      state.imageBindings.some((item) =>
        samePhysicalTarget(resolveImageBindingTarget(store, item), target),
      )
    )
      throw new TemplateError("INVALID_BINDING", "Physical image target is already bound");
    const authoredSource = readTargetSource(store, validated);
    const binding = cloneImageBinding({
      id: createDocumentId(),
      ...validated,
      direction: validated.direction ?? "one-way",
      authoredSource,
    });
    const source = variable.currentValue
      ? ({ type: "asset", ...variable.currentValue } as const)
      : authoredSource;
    const changed = !sameSource(readTargetSource(store, validated), source);
    if (variable.currentValue && changed) await assertImageSourceReady(this.engine, source);
    const current = this.templateState();
    if (current !== state)
      throw new TemplateError(
        "INVALID_BINDING",
        "Template changed while image media was resolving",
      );
    const currentTarget = validateImageBindingTarget(store, validated);
    if (
      !sameTarget(target, currentTarget) ||
      !sameSource(authoredSource, readTargetSource(store, validated))
    )
      throw new TemplateError(
        "INVALID_BINDING",
        "Image binding target changed while image media was resolving",
      );
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        { ...persisted(state), imageBindings: Object.freeze([...state.imageBindings, binding]) },
        [],
        [],
        changed ? [{ target: currentTarget, source }] : [],
      ),
    );
    return binding.id;
  }

  removeImageBinding(id: string): void {
    const state = this.templateState();
    const index = state.imageBindings.findIndex((item) => item.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Image binding ${id} was not found`);
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        ...persisted(state),
        imageBindings: Object.freeze([
          ...state.imageBindings.slice(0, index),
          ...state.imageBindings.slice(index + 1),
        ]),
      }),
    );
  }

  setImageBindingDirection(id: string, direction: TemplateBindingDirection): void {
    const state = this.templateState();
    const index = state.imageBindings.findIndex((binding) => binding.id === id);
    if (index < 0)
      throw new TemplateError("BINDING_NOT_FOUND", `Image binding ${id} was not found`);
    const validated = readBindingDirection(direction);
    if (state.imageBindings[index].direction === validated) return;
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        ...persisted(state),
        imageBindings: Object.freeze(
          state.imageBindings.map((binding, bindingIndex) =>
            bindingIndex === index ? Object.freeze({ ...binding, direction: validated }) : binding,
          ),
        ),
      }),
    );
  }

  async setImageVariableValue(
    id: string,
    value: { readonly sourceId: string; readonly assetId: string } | null,
  ): Promise<void> {
    const state = this.templateState();
    const variable = this.findVariable(id);
    if (variable.type !== "image")
      throw new TemplateError("INVALID_BINDING", "Variable is not an image variable");
    const currentValue = cloneVariableValue(
      value,
      variable,
      new ValidationContext().at("currentValue"),
    ) as typeof value;
    const bindings = state.imageBindings.filter((item) => item.variableId === id);
    if (
      sameSourceReference(variable.currentValue, currentValue) &&
      bindings.every((binding) => {
        const source = currentValue
          ? ({ type: "asset", ...currentValue } as const)
          : binding.authoredSource;
        return sameSource(readTargetSource(this.engine._getBlockStore(), binding), source);
      })
    )
      return;
    const source = currentValue ? ({ type: "asset", ...currentValue } as const) : null;
    const store = this.engine._getBlockStore();
    const changedBindings = bindings.filter((binding) => {
      resolveImageBindingTarget(store, binding);
      return !sameSource(readTargetSource(store, binding), source ?? binding.authoredSource);
    });
    if (source && changedBindings.length > 0) await assertImageSourceReady(this.engine, source);
    const latest = this.templateState();
    if (latest !== state)
      throw new TemplateError(
        "INVALID_BINDING",
        "Template changed while image media was resolving",
      );
    const imageUpdates = changedBindings.map((binding) => ({
      target: validateImageBindingTarget(store, binding),
      source: source ?? binding.authoredSource,
    }));
    const variables = state.variables.map((item) =>
      item.id === id ? createVariableSnapshot(item, item.id, currentValue) : item,
    );
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        { ...persisted(state), variables: Object.freeze(variables) },
        [],
        [],
        imageUpdates,
      ),
    );
  }
}

function sameTarget(
  first: ResolvedImageBindingTarget,
  second: ResolvedImageBindingTarget,
): boolean {
  return (
    first.ownerId === second.ownerId &&
    first.targetId === second.targetId &&
    first.fill === second.fill
  );
}

function samePhysicalTarget(
  first: ResolvedImageBindingTarget,
  second: ResolvedImageBindingTarget,
): boolean {
  return first.targetId === second.targetId && first.fill === second.fill;
}

function persisted(state: ReturnType<ImageBindingAPI["templateState"]>) {
  const {
    properties,
    variables,
    bindings,
    inlineTextBindings,
    propertyBindings,
    imageBindings,
    imagePlaceholders,
  } = state;
  return {
    properties,
    variables,
    bindings,
    inlineTextBindings,
    propertyBindings,
    imageBindings,
    imagePlaceholders,
  };
}

function sameSource(a: ImageSource, b: ImageSource): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function sameSourceReference(
  a: { readonly sourceId: string; readonly assetId: string } | null,
  b: { readonly sourceId: string; readonly assetId: string } | null,
): boolean {
  return a === b || (!!a && !!b && a.sourceId === b.sourceId && a.assetId === b.assetId);
}
