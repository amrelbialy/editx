import type { ImageSource, PropertyValue, TextRun } from "../../block";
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

export class SetTemplateDataCommand implements Command {
  constructor(
    private readonly engine: EngineCore,
    private readonly persisted: DocumentPersistedState,
    private readonly textUpdates: readonly BoundTextUpdate[] = [],
    private readonly propertyUpdates: readonly BoundPropertyUpdate[] = [],
    private readonly imageUpdates: readonly BoundImageUpdate[] = [],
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
    };
    const patches: Patch[] = [];
    if (!samePersistedValue(before, this.persisted)) {
      setDocumentPersistedState(this.engine, this.persisted);
      patches.push({ document: true, before, after: this.persisted });
    }
    const store = this.engine._getBlockStore();
    for (const update of this.textUpdates) {
      const block = store.snapshot(update.blockId);
      if (!block) continue;
      const value = block.properties[TEXT_RUNS];
      const runs = Array.isArray(value) ? (value as TextRun[]) : [];
      const binding = this.persisted.bindings.find(
        (candidate) => candidate.blockId === update.blockId,
      );
      const nextRuns = update.runs
        ? update.runs.map((run) => ({
            text: run.text,
            style: cloneTextRunStyle(run.style),
          }))
        : distributeStylePattern(
            update.text ?? "",
            binding?.stylePattern ?? [{ weight: 1, style: {} }],
          );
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
