import type { TextRun } from "./block";
import {
  assertPropertyMutation,
  type TextRunsMutationIntent,
} from "./block/block-mutation-capabilities";
import { TEXT_RUNS } from "./block/property-keys";
import { getPlainText } from "./block/text-run-utils";
import {
  type BoundTextUpdate,
  resolveBoundTextRuns,
  SetTemplateDataCommand,
} from "./controller/commands/set-template-data-command";
import type { DocumentState } from "./document-state";
import type { EngineCore } from "./engine-core";
import { resolveInlineTextSource } from "./inline-text-binding-resolution";
import { captureStylePattern } from "./template-text-style-pattern";
import { TemplateError } from "./template-variable-types";
import { createVariableSnapshot } from "./template-variable-validation";

export function applyTwoWayTextMutation(
  engine: EngineCore,
  state: DocumentState,
  bindingIndex: number,
  runs: TextRun[],
  intent: TextRunsMutationIntent,
): void {
  const editedBinding = state.bindings[bindingIndex];
  const variableIndex = state.variables.findIndex(
    (variable) => variable.id === editedBinding.variableId,
  );
  const variable = state.variables[variableIndex];
  if (!variable || variable.type !== "text")
    throw new TemplateError("INVALID_BINDING", "Two-way text binding variable is invalid");

  const text = getPlainText(runs);
  const variables = state.variables.map((candidate, index) =>
    index === variableIndex ? createVariableSnapshot(candidate, candidate.id, text) : candidate,
  );
  const bindings = state.bindings.map((binding, index) =>
    index === bindingIndex
      ? Object.freeze({ ...binding, stylePattern: captureStylePattern(runs) })
      : binding,
  );
  const updates: BoundTextUpdate[] = bindings
    .filter((binding) => binding.variableId === variable.id)
    .map((binding) =>
      binding.id === editedBinding.id
        ? { blockId: binding.blockId, runs }
        : { blockId: binding.blockId, text },
    );
  updates.push(
    ...state.inlineTextBindings
      .filter((binding) =>
        binding.source.some(
          (segment) => segment.kind === "variable" && segment.variableId === variable.id,
        ),
      )
      .map((binding) => ({
        blockId: binding.blockId,
        runs: resolveInlineTextSource(binding.source, variables),
      })),
  );

  prevalidateTextUpdates(engine, bindings, updates, editedBinding.blockId, intent);
  engine.exec(
    new SetTemplateDataCommand(
      engine,
      {
        properties: state.properties,
        variables: Object.freeze(variables),
        bindings: Object.freeze(bindings),
        inlineTextBindings: state.inlineTextBindings,
        propertyBindings: state.propertyBindings,
        imageBindings: state.imageBindings,
        imagePlaceholders: state.imagePlaceholders,
      },
      updates,
    ),
  );
}

function prevalidateTextUpdates(
  engine: EngineCore,
  bindings: DocumentState["bindings"],
  updates: readonly BoundTextUpdate[],
  editedBlockId: number,
  intent: TextRunsMutationIntent,
): void {
  const store = engine._getBlockStore();
  for (const update of updates) {
    const block = store.get(update.blockId);
    if (!block || block.type !== "text" || !Array.isArray(block.properties[TEXT_RUNS])) {
      throw new TemplateError("INVALID_BINDING", `Bound text target ${update.blockId} is invalid`);
    }
    assertPropertyMutation(
      store,
      update.blockId,
      TEXT_RUNS,
      resolveBoundTextRuns(update, bindings),
      update.blockId === editedBlockId ? intent : "text",
    );
  }
}
