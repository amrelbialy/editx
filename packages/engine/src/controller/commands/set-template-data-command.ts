import type { ImageSource, PropertyValue, TextRun } from "../../block";
import { assertPropertyMutation } from "../../block/block-mutation-capabilities";
import { TEXT_RUNS } from "../../block/property-keys";
import { getPlainText } from "../../block/text-run-utils";
import { samePersistedValue } from "../../document-change-equality";
import {
  type DocumentPersistedState,
  getDocumentState,
  setDocumentPersistedState,
} from "../../document-state";
import type { EngineCore } from "../../engine-core";
import type { Patch } from "../../history-manager";
import type { ResolvedImageBindingTarget } from "../../image-binding-target";
import type { BoundPropertyUpdate } from "../../property-binding-resolution";
import type { VariableChangeSource } from "../../template-data-types";
import { cloneTextRunStyle, distributeStylePattern } from "../../template-text-style-pattern";
import type { Command } from "./commands.types";
import { ReplaceImageSourceCommand } from "./replace-image-source-command";

export interface BoundTextUpdate {
  readonly blockId: number;
  readonly text?: string;
  readonly runs?: readonly TextRun[];
}

export interface BoundImageUpdate {
  readonly target: ResolvedImageBindingTarget;
  readonly source: ImageSource;
}

export function resolveBoundTextRuns(
  update: BoundTextUpdate,
  bindings: DocumentPersistedState["bindings"],
): TextRun[] {
  if (update.runs)
    return update.runs.map((run) => ({ text: run.text, style: cloneTextRunStyle(run.style) }));
  const binding = bindings.find((candidate) => candidate.blockId === update.blockId);
  return distributeStylePattern(
    update.text ?? "",
    binding?.stylePattern ?? [{ weight: 1, style: {} }],
  );
}

export class SetTemplateDataCommand implements Command {
  constructor(
    private readonly engine: EngineCore,
    private readonly persisted: DocumentPersistedState,
    private readonly textUpdates: readonly BoundTextUpdate[] = [],
    private readonly propertyUpdates: readonly BoundPropertyUpdate[] = [],
    private readonly imageUpdates: readonly BoundImageUpdate[] = [],
    private readonly variableChangeSource: VariableChangeSource = "direct",
  ) {}

  do(): Patch[] {
    const state = getDocumentState(this.engine);
    const before = {
      properties: state.properties,
      variables: state.variables,
      bindings: state.bindings,
      inlineTextBindings: state.inlineTextBindings,
      propertyBindings: state.propertyBindings,
      imageBindings: state.imageBindings,
      imagePlaceholders: state.imagePlaceholders,
    };
    const store = this.engine._getBlockStore();
    if (this.variableChangeSource === "apply-data") {
      for (const update of this.textUpdates)
        assertPropertyMutation(
          store,
          update.blockId,
          TEXT_RUNS,
          resolveBoundTextRuns(update, this.persisted.bindings),
          "text",
        );
      for (const update of this.propertyUpdates)
        assertPropertyMutation(store, update.blockId, update.key, update.value);
    }
    const patches: Patch[] = [];
    if (!samePersistedValue(before, this.persisted)) {
      setDocumentPersistedState(this.engine, this.persisted);
      patches.push({
        document: true,
        before,
        after: this.persisted,
        variableChangeSource: this.variableChangeSource,
      });
    }
    for (const update of this.textUpdates) {
      const block = store.snapshot(update.blockId);
      if (!block) continue;
      const value = block.properties[TEXT_RUNS];
      const runs = Array.isArray(value) ? (value as TextRun[]) : [];
      const nextRuns = resolveBoundTextRuns(update, this.persisted.bindings);
      if (getPlainText(runs) === getPlainText(nextRuns) && samePersistedValue(runs, nextRuns))
        continue;
      store.setProperty(update.blockId, TEXT_RUNS, nextRuns);
      patches.push({
        id: update.blockId,
        before: block,
        after: store.snapshot(update.blockId),
      });
    }
    for (const update of this.propertyUpdates) {
      const before = store.snapshot(update.blockId);
      if (!before) continue;
      const current = before.properties[update.key];
      if (samePersistedValue(current, update.value)) continue;
      store.setProperty(update.blockId, update.key, update.value as PropertyValue);
      patches.push({ id: update.blockId, before, after: store.snapshot(update.blockId) });
    }
    for (const update of this.imageUpdates) {
      patches.push(
        ...new ReplaceImageSourceCommand(
          store,
          update.target.targetId,
          update.source,
          update.target.fill,
        ).do(),
      );
    }
    return patches;
  }
}
