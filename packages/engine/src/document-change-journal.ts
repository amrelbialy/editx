import type { BlockData } from "./block/block.types";
import type { BlockStore } from "./block/block-store";
import type { DocumentChangeOrigin } from "./document-change";
import { samePersistedValue } from "./document-change-equality";
import type { DocumentImpactIndex } from "./document-impact-index";
import type { DocumentPersistedState } from "./document-state";
import { getDocumentRootSceneId, getDocumentState } from "./document-state";
import { ValidationContext } from "./document-validation-context";
import type { EngineCore } from "./engine-core";
import { isBlockPatch, type Patch } from "./history-manager";
import type { TemplateVariableChange, VariableChangeSource } from "./template-data-types";
import { cloneVariableValue } from "./template-variable-validation";

interface ChangeState {
  readonly documentId: string;
  readonly persisted: DocumentPersistedState;
  readonly rootSceneId: number | null;
}

function readState(engine: EngineCore): ChangeState {
  const state = getDocumentState(engine);
  return {
    documentId: state.id,
    persisted: {
      properties: state.properties,
      variables: state.variables,
      bindings: state.bindings,
      inlineTextBindings: state.inlineTextBindings,
      propertyBindings: state.propertyBindings,
      imageBindings: state.imageBindings,
      imagePlaceholders: state.imagePlaceholders,
    },
    rootSceneId: getDocumentRootSceneId(engine),
  };
}

export class DocumentChangeJournal {
  readonly beforeState: ChangeState;
  afterState: ChangeState;
  readonly before = new Map<number, BlockData | null>();
  readonly after = new Map<number, BlockData | null>();
  #pending = new Set<number>();
  #stateWritten = false;
  #variableSources = new Set<Exclude<VariableChangeSource, "mixed">>();
  closed = false;
  captured = false;

  constructor(
    readonly engine: EngineCore,
    public origin: DocumentChangeOrigin,
  ) {
    this.beforeState = readState(engine);
    this.afterState = this.beforeState;
  }

  record(id: number, store: BlockStore): void {
    if (!this.before.has(id)) this.before.set(id, store.snapshot(id));
    this.#pending.add(id);
  }

  recordState(): void {
    this.#stateWritten = true;
  }

  recordVariableSources(patches: readonly Patch[]): void {
    for (const patch of patches) {
      if (isBlockPatch(patch) || !variablesChanged(patch.before.variables, patch.after.variables))
        continue;
      const source = patch.variableChangeSource;
      if (source === "apply-data") this.#variableSources.add(source);
      else this.#variableSources.add("direct");
    }
  }

  variableChangeSource(): VariableChangeSource {
    return this.#variableSources.size > 1
      ? "mixed"
      : (this.#variableSources.values().next().value ?? "direct");
  }

  variableChanges(): readonly TemplateVariableChange[] {
    const afterById = new Map(
      this.afterState.persisted.variables.map((variable) => [variable.id, variable]),
    );
    const changes: TemplateVariableChange[] = [];
    for (const before of this.beforeState.persisted.variables) {
      const after = afterById.get(before.id);
      if (
        !after ||
        before.type !== after.type ||
        samePersistedValue(before.currentValue, after.currentValue)
      )
        continue;
      changes.push(
        Object.freeze({
          variableId: after.id,
          key: after.key,
          type: after.type,
          before: cloneVariableValue(
            before.currentValue,
            before,
            new ValidationContext().at("before"),
          ),
          after: cloneVariableValue(after.currentValue, after, new ValidationContext().at("after")),
        }) as TemplateVariableChange,
      );
    }
    return Object.freeze(changes);
  }

  capture(store: BlockStore, index: DocumentImpactIndex): void {
    for (const id of this.#pending) {
      const block = store.snapshot(id);
      this.after.set(id, block);
      index.update(id, block);
    }

    this.#pending.clear();
    this.afterState = this.#stateWritten
      ? readState(this.engine)
      : { ...this.afterState, rootSceneId: getDocumentRootSceneId(this.engine) };
    this.#stateWritten = false;
    this.captured = true;
  }

  changes(index: DocumentImpactIndex) {
    const changedBlockIds = [...this.before.keys()].filter(
      (id) => !samePersistedValue(this.before.get(id), this.after.get(id)),
    );
    if (changedBlockIds.length === 0 && samePersistedValue(this.beforeState, this.afterState))
      return null;
    return {
      documentId: this.afterState.documentId,
      origin: this.origin,
      changedBlockIds: Object.freeze(changedBlockIds),
      affectedPageIds: Object.freeze(
        index.affectedPages(
          changedBlockIds,
          this.before,
          this.after,
          this.beforeState.rootSceneId,
          this.afterState.rootSceneId,
        ),
      ),
    };
  }
}

function variablesChanged(
  before: DocumentPersistedState["variables"],
  after: DocumentPersistedState["variables"],
): boolean {
  const afterById = new Map(after.map((variable) => [variable.id, variable]));
  return before.some((variable) => {
    const next = afterById.get(variable.id);
    return !!next && !samePersistedValue(variable.currentValue, next.currentValue);
  });
}
