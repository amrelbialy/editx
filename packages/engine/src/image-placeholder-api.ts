import { assertCapability } from "./block/block-capabilities";
import { SetTemplateDataCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import { getDocumentState } from "./document-state";
import type { ImageAssetReference } from "./image-asset";
import { ImageBindingAPI } from "./image-binding-api";
import {
  readTargetSource,
  resolveImageBindingTarget,
  validateImageBindingTarget,
} from "./image-binding-target";
import { assertImageAccepted, inspectImageAsset } from "./image-placeholder-readiness";
import {
  type ImagePlaceholder,
  type ImagePlaceholderDefinition,
  ImagePlaceholderError,
  type ImagePlaceholderUpdate,
} from "./image-placeholder-types";
import {
  cloneImagePlaceholder,
  readImagePlaceholderDefinition,
} from "./image-placeholder-validation";

export class ImagePlaceholderAPI extends ImageBindingAPI {
  listImagePlaceholders(): readonly ImagePlaceholder[] {
    return Object.freeze(this.templateState().imagePlaceholders.map(cloneImagePlaceholder));
  }

  getImagePlaceholder(id: string): ImagePlaceholder {
    const value = this.templateState().imagePlaceholders.find((item) => item.id === id);
    if (!value)
      throw new ImagePlaceholderError("PLACEHOLDER_NOT_FOUND", `Placeholder ${id} was not found`);
    return cloneImagePlaceholder(value);
  }

  getImagePlaceholderByKey(key: string): ImagePlaceholder {
    const value = this.templateState().imagePlaceholders.find((item) => item.key === key);
    if (!value)
      throw new ImagePlaceholderError(
        "PLACEHOLDER_NOT_FOUND",
        `Placeholder ${key} was not found`,
        key,
      );
    return cloneImagePlaceholder(value);
  }

  createImagePlaceholder(definition: ImagePlaceholderDefinition): string {
    const state = this.templateState();
    const value = readImagePlaceholderDefinition(definition);
    this.assertUnique(value, state.imagePlaceholders);
    validateImageBindingTarget(this.engine._getBlockStore(), value);
    const placeholder = cloneImagePlaceholder({ id: createDocumentId(), ...value });
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        ...persisted(state),
        imagePlaceholders: Object.freeze([...state.imagePlaceholders, placeholder]),
      }),
    );
    return placeholder.id;
  }

  updateImagePlaceholder(id: string, update: ImagePlaceholderUpdate): void {
    const state = this.templateState();
    const index = state.imagePlaceholders.findIndex((item) => item.id === id);
    if (index < 0)
      throw new ImagePlaceholderError("PLACEHOLDER_NOT_FOUND", `Placeholder ${id} was not found`);
    const current = state.imagePlaceholders[index];
    if (
      !update ||
      typeof update !== "object" ||
      Object.keys(update).some((key) => !["required", "acceptedMedia", "permissions"].includes(key))
    )
      throw new ImagePlaceholderError(
        "INVALID_PLACEHOLDER",
        "Placeholder key and target are immutable",
        current.key,
      );
    const value = readImagePlaceholderDefinition({ ...current, ...update });
    const next = cloneImagePlaceholder({ id, ...value });
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        ...persisted(state),
        imagePlaceholders: Object.freeze(
          state.imagePlaceholders.map((item, itemIndex) => (itemIndex === index ? next : item)),
        ),
      }),
    );
  }

  removeImagePlaceholder(id: string): void {
    const state = this.templateState();
    const index = state.imagePlaceholders.findIndex((item) => item.id === id);
    if (index < 0)
      throw new ImagePlaceholderError("PLACEHOLDER_NOT_FOUND", `Placeholder ${id} was not found`);
    this.engine.exec(
      new SetTemplateDataCommand(this.engine, {
        ...persisted(state),
        imagePlaceholders: Object.freeze([
          ...state.imagePlaceholders.slice(0, index),
          ...state.imagePlaceholders.slice(index + 1),
        ]),
      }),
    );
  }

  async replaceImagePlaceholder(key: string, reference: ImageAssetReference | null): Promise<void> {
    const state = this.templateState();
    const selected = state.imagePlaceholders.find((item) => item.key === key);
    if (!selected)
      throw new ImagePlaceholderError(
        "PLACEHOLDER_NOT_FOUND",
        `Placeholder ${key} was not found`,
        key,
      );
    if (!selected.permissions.replace)
      throw new ImagePlaceholderError(
        "REPLACEMENT_NOT_ALLOWED",
        `Placeholder ${key} cannot be replaced`,
        key,
      );
    const value = readReference(reference);
    const store = this.engine._getBlockStore();
    const selectedTarget = validateImageBindingTarget(store, selected);
    assertCapability(store, selectedTarget.targetId, "contentReplaceable");
    const selectedSource = readTargetSource(store, selected);
    const binding = state.imageBindings.find((item) =>
      sameTarget(resolveImageBindingTarget(store, item), selectedTarget),
    );
    const affected = binding
      ? state.imageBindings.filter((item) => item.variableId === binding.variableId)
      : [];
    const affectedPlaceholders = state.imagePlaceholders.filter((placeholder) =>
      affected.some((item) =>
        sameTarget(
          resolveImageBindingTarget(store, item),
          resolveImageBindingTarget(store, placeholder),
        ),
      ),
    );
    if (value) {
      const metadata = await inspectImageAsset(this.engine, value);
      for (const placeholder of affectedPlaceholders.length ? affectedPlaceholders : [selected])
        assertImageAccepted(placeholder, metadata, value);
    }
    if (getDocumentState(this.engine) !== state)
      throw new ImagePlaceholderError(
        "STALE_STATE",
        "Template changed during image resolution",
        key,
      );
    const currentTarget = validateImageBindingTarget(store, selected);
    if (
      currentTarget.targetId !== selectedTarget.targetId ||
      JSON.stringify(readTargetSource(store, selected)) !== JSON.stringify(selectedSource)
    )
      throw new ImagePlaceholderError("STALE_STATE", "Placeholder target changed", key);
    if (binding) {
      await this.setImageVariableValue(binding.variableId, value);
      return;
    }
    const source = value ? ({ type: "asset", ...value } as const) : ({ type: "none" } as const);
    this.engine.exec(
      new SetTemplateDataCommand(
        this.engine,
        persisted(state),
        [],
        [],
        [{ target: selectedTarget, source }],
      ),
    );
  }

  private assertUnique(
    value: ImagePlaceholderDefinition,
    placeholders: readonly ImagePlaceholder[],
  ): void {
    if (placeholders.some((item) => item.key === value.key))
      throw new ImagePlaceholderError("DUPLICATE_KEY", `Placeholder key ${value.key} is in use`);
    const store = this.engine._getBlockStore();
    const target = resolveImageBindingTarget(store, value);
    if (
      placeholders.some(
        (item) => resolveImageBindingTarget(store, item).targetId === target.targetId,
      )
    )
      throw new ImagePlaceholderError(
        "INVALID_PLACEHOLDER",
        "Physical image target already has a placeholder",
      );
  }
}

function persisted(state: ReturnType<ImagePlaceholderAPI["templateState"]>) {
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

function sameTarget(
  first: { readonly targetId: number; readonly fill: boolean },
  second: { readonly targetId: number; readonly fill: boolean },
): boolean {
  return first.targetId === second.targetId && first.fill === second.fill;
}

function readReference(value: ImageAssetReference | null): ImageAssetReference | null {
  if (value === null) return null;
  if (
    !value ||
    typeof value.sourceId !== "string" ||
    !value.sourceId ||
    typeof value.assetId !== "string" ||
    !value.assetId
  )
    throw new TypeError("Placeholder replacement requires a stable asset reference or null");
  return Object.freeze({ sourceId: value.sourceId, assetId: value.assetId });
}
