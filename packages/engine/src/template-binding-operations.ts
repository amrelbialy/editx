import type { PropertyValue, TextRun } from "./block";
import {
  assertPropertyMutation,
  type TextRunsMutationIntent,
} from "./block/block-mutation-capabilities";
import { TEXT_CONTENT, TEXT_RUNS } from "./block/property-keys";
import { getPlainText } from "./block/text-run-utils";
import { SetTemplateDataCommand } from "./controller/commands";
import { createDocumentId } from "./document-id";
import { getDocumentState } from "./document-state";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import type { EngineCore } from "./engine-core";
import { cloneInlineTextSource } from "./inline-text-binding-validation";
import { clonePropertyBinding } from "./property-binding-validation";
import { captureStylePattern, cloneStylePattern } from "./template-text-style-pattern";
import { TemplateError } from "./template-variable-types";
import { applyTwoWayTextMutation } from "./two-way-text-binding";

export function assertUnboundTextMutation(
  engine: EngineCore,
  blockId: number,
  key: string,
  value: PropertyValue,
): void {
  if (key !== TEXT_CONTENT && key !== TEXT_RUNS) return;
  const state = getDocumentState(engine);
  if (
    state.properties.kind !== EDITX_TEMPLATE_KIND ||
    (!state.bindings.some((binding) => binding.blockId === blockId) &&
      !state.inlineTextBindings.some((binding) => binding.blockId === blockId))
  )
    return;
  if (state.inlineTextBindings.some((binding) => binding.blockId === blockId)) {
    throw new TemplateError(
      "INVALID_BINDING",
      `Inline-bound text block ${blockId} cannot be edited directly`,
    );
  }
  if (key === TEXT_RUNS) {
    const current = engine._getBlockStore().getProperty(blockId, TEXT_RUNS);
    const before = Array.isArray(current) ? getPlainText(current as TextRun[]) : "";
    const after = Array.isArray(value) ? getPlainText(value as TextRun[]) : "";
    if (before === after) return;
  } else if (engine._getBlockStore().getProperty(blockId, key) === value) return;
  throw new TemplateError(
    "INVALID_BINDING",
    `Bound text block ${blockId} cannot be edited directly`,
  );
}

export function applyBoundTextRunsMutation(
  engine: EngineCore,
  blockId: number,
  runs: TextRun[],
  intent: TextRunsMutationIntent,
): boolean {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return false;
  if (state.inlineTextBindings.some((binding) => binding.blockId === blockId)) {
    throw new TemplateError(
      "INVALID_BINDING",
      `Inline-bound text block ${blockId} cannot be edited directly`,
    );
  }
  const bindingIndex = state.bindings.findIndex((binding) => binding.blockId === blockId);
  if (bindingIndex < 0) return false;
  if (state.bindings[bindingIndex].direction === "two-way") {
    applyTwoWayTextMutation(engine, state, bindingIndex, runs, intent);
    return true;
  }
  const store = engine._getBlockStore();
  const current = store.getProperty(blockId, TEXT_RUNS);
  const before = Array.isArray(current) ? getPlainText(current as TextRun[]) : "";
  if (before !== getPlainText(runs)) {
    throw new TemplateError(
      "INVALID_BINDING",
      `Bound text block ${blockId} cannot be edited directly`,
    );
  }
  assertPropertyMutation(store, blockId, TEXT_RUNS, runs, intent);
  const bindings = state.bindings.map((binding, index) =>
    index === bindingIndex
      ? Object.freeze({ ...binding, stylePattern: captureStylePattern(runs) })
      : binding,
  );
  engine.exec(
    new SetTemplateDataCommand(
      engine,
      {
        properties: state.properties,
        variables: state.variables,
        bindings: Object.freeze(bindings),
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: state.propertyBindings,
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      },
      [{ blockId, runs }],
    ),
  );
  return true;
}

export function removeBindingsForBlocks(engine: EngineCore, blockIds: ReadonlySet<number>): void {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return;
  const bindings = state.bindings.filter((binding) => !blockIds.has(binding.blockId));
  const inlineTextBindings = state.inlineTextBindings.filter(
    (binding) => !blockIds.has(binding.blockId),
  );
  const propertyBindings = state.propertyBindings.filter(
    (binding) => !blockIds.has(binding.blockId),
  );
  const imageBindings = state.imageBindings.filter((binding) => !blockIds.has(binding.blockId));
  const imagePlaceholders = state.imagePlaceholders.filter(
    (placeholder) => !blockIds.has(placeholder.blockId),
  );
  if (
    bindings.length === state.bindings.length &&
    inlineTextBindings.length === state.inlineTextBindings.length &&
    propertyBindings.length === state.propertyBindings.length &&
    imageBindings.length === state.imageBindings.length &&
    imagePlaceholders.length === state.imagePlaceholders.length
  )
    return;
  engine.exec(
    new SetTemplateDataCommand(engine, {
      properties: state.properties,
      variables: state.variables,
      bindings: Object.freeze(bindings),
      inlineTextBindings: Object.freeze(inlineTextBindings),
      propertyBindings: Object.freeze(propertyBindings),
      imageBindings: Object.freeze(imageBindings),
      imagePlaceholders: Object.freeze(imagePlaceholders),
    }),
  );
}

export function duplicateBindings(engine: EngineCore, blockIds: ReadonlyMap<number, number>): void {
  const state = getDocumentState(engine);
  if (state.properties.kind !== EDITX_TEMPLATE_KIND) return;
  const copies = state.bindings.flatMap((binding) => {
    const blockId = blockIds.get(binding.blockId);
    return blockId === undefined
      ? []
      : [
          Object.freeze({
            ...binding,
            id: createDocumentId(),
            blockId,
            stylePattern: cloneStylePattern(binding.stylePattern),
          }),
        ];
  });
  const inlineCopies = state.inlineTextBindings.flatMap((binding) => {
    const blockId = blockIds.get(binding.blockId);
    return blockId === undefined
      ? []
      : [
          Object.freeze({
            ...binding,
            id: createDocumentId(),
            blockId,
            source: cloneInlineTextSource(binding.source),
          }),
        ];
  });
  const propertyCopies = state.propertyBindings.flatMap((binding) => {
    const blockId = blockIds.get(binding.blockId);
    return blockId === undefined
      ? []
      : [
          clonePropertyBinding({
            ...binding,
            id: createDocumentId(),
            blockId,
          }),
        ];
  });
  const imageCopies = state.imageBindings.flatMap((binding) => {
    const blockId = blockIds.get(binding.blockId);
    return blockId === undefined
      ? []
      : [
          Object.freeze({
            ...binding,
            id: createDocumentId(),
            blockId,
            authoredSource: Object.freeze({ ...binding.authoredSource }),
          }),
        ];
  });
  if (
    copies.length === 0 &&
    inlineCopies.length === 0 &&
    propertyCopies.length === 0 &&
    imageCopies.length === 0
  )
    return;
  engine.exec(
    new SetTemplateDataCommand(engine, {
      properties: state.properties,
      variables: state.variables,
      bindings: Object.freeze([...state.bindings, ...copies]),
      inlineTextBindings: Object.freeze([...state.inlineTextBindings, ...inlineCopies]),
      propertyBindings: Object.freeze([...state.propertyBindings, ...propertyCopies]),
      imageBindings: Object.freeze([...state.imageBindings, ...imageCopies]),
      imagePlaceholders: state.imagePlaceholders,
    }),
  );
}

export function collectBlockTreeIds(engine: EngineCore, rootId: number): ReadonlySet<number> {
  const store = engine._getBlockStore();
  const ids = new Set<number>();
  const visit = (id: number): void => {
    if (ids.has(id)) return;
    const block = store.get(id);
    if (!block) return;
    ids.add(id);
    if (block.shapeId !== null) visit(block.shapeId);
    if (block.fillId !== null) visit(block.fillId);
    for (const effectId of block.effectIds) visit(effectId);
    for (const childId of block.children) visit(childId);
  };
  visit(rootId);
  return ids;
}
