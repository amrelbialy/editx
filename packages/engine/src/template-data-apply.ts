import { type ImageSource, TEXT_RUNS } from "./block";
import { BlockCapabilityError } from "./block/block-capabilities";
import { assertPropertyMutation } from "./block/block-mutation-capabilities";
import {
  type BoundImageUpdate,
  type BoundTextUpdate,
  resolveBoundTextRuns,
  SetTemplateDataCommand,
} from "./controller/commands/set-template-data-command";
import { samePersistedValue } from "./document-change-equality";
import { type DocumentState, getDocumentState } from "./document-state";
import type { EngineCore } from "./engine-core";
import {
  readTargetSource,
  resolveImageBindingTarget,
  validateImageBindingTarget,
} from "./image-binding-target";
import { resolveInlineTextSource } from "./inline-text-binding-resolution";
import type { BoundPropertyUpdate } from "./property-binding-resolution";
import { resolvePropertyUpdates } from "./property-binding-resolution";
import { probeTemplateDataImages } from "./template-data-images";
import type {
  ApplyDataError,
  ApplyDataMode,
  ApplyDataResult,
  TemplateDataRecord,
} from "./template-data-types";
import { dataError as error, validateRecord } from "./template-data-validation";
import { TemplateError, type TemplateVariable } from "./template-variable-types";

interface Plan {
  readonly variables: readonly TemplateVariable[];
  readonly text: readonly BoundTextUpdate[];
  readonly properties: readonly BoundPropertyUpdate[];
  readonly images: readonly BoundImageUpdate[];
  readonly probeImages: readonly BoundImageUpdate[];
  readonly targetSnapshots: ReadonlyMap<number, unknown>;
}

export async function applyTemplateData(
  engine: EngineCore,
  state: DocumentState,
  record: TemplateDataRecord,
  mode: ApplyDataMode,
): Promise<ApplyDataResult> {
  const errors: ApplyDataError[] = [];
  const variables = validateRecord(state.variables, record, mode, errors);
  let plan = variables ? createPlan(engine, state, variables, errors) : null;
  if (!plan) return result(false, errors);

  if (plan.probeImages.length > 0) {
    errors.push(...(await probeTemplateDataImages(engine, state, plan.probeImages)));
  }
  if (getDocumentState(engine) !== state || targetsChanged(engine, plan.targetSnapshots))
    return result(false, [
      ...errors,
      error("", "STALE_STATE", "Template data or a bound target changed while applying data"),
    ]);
  if (plan.probeImages.length > 0 && errors.length === 0)
    plan = createPlan(engine, state, plan.variables, errors);
  if (errors.length > 0) return result(false, errors);

  engine.exec(
    new SetTemplateDataCommand(
      engine,
      {
        properties: state.properties,
        variables: plan.variables,
        bindings: state.bindings,
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: state.propertyBindings,
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      },
      plan.text,
      plan.properties,
      plan.images,
      "apply-data",
    ),
  );
  return result(true, []);
}

function createPlan(
  engine: EngineCore,
  state: DocumentState,
  variables: readonly TemplateVariable[],
  errors: ApplyDataError[],
): Plan {
  const store = engine._getBlockStore();
  const changed = new Set(
    variables
      .filter(
        (variable, index) =>
          !samePersistedValue(variable.currentValue, state.variables[index].currentValue),
      )
      .map((variable) => variable.id),
  );
  const text: BoundTextUpdate[] = [];
  const properties: BoundPropertyUpdate[] = [];
  const images: BoundImageUpdate[] = [];
  const probeImages: BoundImageUpdate[] = [];
  const targetIds = new Set<number>();

  const addText = (update: BoundTextUpdate, key: string, bindingId: string) => {
    try {
      const runs = resolveBoundTextRuns(update, state.bindings);
      assertPropertyMutation(store, update.blockId, TEXT_RUNS, runs, "text");
      text.push({ blockId: update.blockId, runs });
      targetIds.add(update.blockId);
    } catch (cause) {
      if (!(cause instanceof BlockCapabilityError)) throw cause;
      errors.push(error(key, "INVALID_TARGET", cause.message, bindingId));
    }
  };
  for (const binding of state.bindings.filter((item) => changed.has(item.variableId))) {
    const block = store.get(binding.blockId);
    if (!block || block.type !== "text" || !Array.isArray(block.properties[TEXT_RUNS])) {
      errors.push(targetError(state, binding.variableId, binding.id));
      continue;
    }
    const variable = variables.find((item) => item.id === binding.variableId);
    if (variable?.type !== "text") throw new Error("Invalid whole-text binding variable");
    addText(
      { blockId: binding.blockId, text: variable.currentValue ?? "" },
      variable.key,
      binding.id,
    );
  }
  for (const binding of state.inlineTextBindings) {
    const segment = binding.source.find(
      (item) => item.kind === "variable" && changed.has(item.variableId),
    );
    if (segment?.kind !== "variable") continue;
    const key = variables.find((item) => item.id === segment.variableId)?.key ?? "";
    const block = store.get(binding.blockId);
    if (!block || block.type !== "text") {
      errors.push(
        error(key, "INVALID_TARGET", "Inline text binding target is invalid", binding.id),
      );
      continue;
    }
    addText(
      { blockId: binding.blockId, runs: resolveInlineTextSource(binding.source, variables) },
      key,
      binding.id,
    );
  }
  for (const binding of state.propertyBindings.filter((item) => changed.has(item.variableId))) {
    try {
      const [update] = resolvePropertyUpdates(store, [binding], variables);
      assertPropertyMutation(store, update.blockId, update.key, update.value);
      properties.push(update);
      targetIds.add(binding.blockId);
      targetIds.add(update.blockId);
    } catch (cause) {
      if (!(cause instanceof BlockCapabilityError || cause instanceof TemplateError)) throw cause;
      errors.push(targetError(state, binding.variableId, binding.id, cause.message));
    }
  }
  for (const binding of state.imageBindings.filter((item) => changed.has(item.variableId))) {
    const variable = variables.find((item) => item.id === binding.variableId)!;
    const source: ImageSource =
      variable.type === "image" && variable.currentValue
        ? { type: "asset", ...variable.currentValue }
        : binding.authoredSource;
    try {
      const target = resolveImageBindingTarget(store, binding);
      targetIds.add(target.ownerId);
      targetIds.add(target.targetId);
      if (!samePersistedValue(readTargetSource(store, binding), source)) {
        validateImageBindingTarget(store, binding);
        const update = { target, source };
        images.push(update);
        if (variable.currentValue !== null) probeImages.push(update);
      }
    } catch (cause) {
      if (!(cause instanceof BlockCapabilityError || cause instanceof TemplateError)) throw cause;
      errors.push(targetError(state, binding.variableId, binding.id, cause.message));
    }
  }
  return {
    variables,
    text,
    properties,
    images,
    probeImages,
    targetSnapshots: new Map([...targetIds].map((id) => [id, store.snapshot(id)])),
  };
}

function targetsChanged(engine: EngineCore, snapshots: ReadonlyMap<number, unknown>): boolean {
  const store = engine._getBlockStore();
  return [...snapshots].some(([id, snapshot]) => !samePersistedValue(snapshot, store.snapshot(id)));
}

function targetError(
  state: DocumentState,
  variableId: string,
  bindingId: string,
  message = "Bound target is no longer valid",
): ApplyDataError {
  const key = state.variables.find((item) => item.id === variableId)?.key ?? "";
  return error(key, "INVALID_TARGET", message, bindingId);
}

function result(applied: boolean, errors: readonly ApplyDataError[]): ApplyDataResult {
  return Object.freeze({
    applied,
    success: errors.length === 0,
    errors: Object.freeze([...errors]),
  });
}
