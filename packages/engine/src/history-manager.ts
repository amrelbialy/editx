import type { BlockData } from "./block/block.types";
import { samePersistedValue } from "./document-change-equality";
import type { DocumentPersistedState } from "./document-state";
import { invertHistoryPatch } from "./page-history";
import type { VariableChangeSource } from "./template-data-types";

export interface BlockPatch {
  id: number;
  before: BlockData | null;
  after: BlockData | null;
}

export interface DocumentPatch {
  readonly document: true;
  readonly before: DocumentPersistedState;
  readonly after: DocumentPersistedState;
  readonly variableChangeSource?: VariableChangeSource;
}

export type Patch = BlockPatch | DocumentPatch;

export function isBlockPatch(patch: Patch): patch is BlockPatch {
  return "id" in patch;
}

export function hasNetPersistedChanges(patches: readonly Patch[]): boolean {
  const blocks = new Map<number, { before: BlockData | null; after: BlockData | null }>();
  let documentBefore: DocumentPersistedState | undefined;
  let documentAfter: DocumentPersistedState | undefined;
  for (const patch of patches) {
    if (isBlockPatch(patch)) {
      const current = blocks.get(patch.id);
      blocks.set(patch.id, {
        before: current ? current.before : patch.before,
        after: patch.after,
      });
    } else {
      documentBefore ??= patch.before;
      documentAfter = patch.after;
    }
  }
  if (
    documentBefore !== undefined &&
    documentAfter !== undefined &&
    !samePersistedValue(documentBefore, documentAfter)
  )
    return true;
  return [...blocks.values()].some(({ before, after }) => !samePersistedValue(before, after));
}

export class HistoryManager {
  #stack: Patch[][] = [];
  #index = -1;

  push(patches: Patch[]) {
    // Remove redo history if new action is triggered
    this.#stack = this.#stack.slice(0, this.#index + 1);

    this.#stack.push(patches);
    this.#index++;
  }

  undo(): Patch[] | null {
    if (!this.canUndo()) return null;

    const patches = this.#stack[this.#index];
    this.#index--;

    // Return patches *in reverse order*, so undo applies them correctly
    return patches.map(invertHistoryPatch).reverse();
  }

  redo(): Patch[] | null {
    if (!this.canRedo()) return null;

    this.#index++;
    const patches = this.#stack[this.#index];

    // redo applies normally (after)
    return patches;
  }

  canUndo() {
    return this.#index >= 0;
  }

  canRedo() {
    return this.#index < this.#stack.length - 1;
  }

  clear() {
    this.#stack = [];
    this.#index = -1;
  }
}
