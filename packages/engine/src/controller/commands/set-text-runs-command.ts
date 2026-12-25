import type { TextRun } from "../../block/block.types";
import {
  assertPropertyMutation,
  type TextRunsMutationIntent,
} from "../../block/block-mutation-capabilities";
import type { BlockStore } from "../../block/block-store";
import { TEXT_RUNS } from "../../block/property-keys";
import type { Patch } from "../../history-manager";
import { PatchCommand } from "./patch-command";

/** Internal intent-bearing path used by semantic text APIs. */
export class SetTextRunsCommand extends PatchCommand {
  constructor(
    private readonly store: BlockStore,
    private readonly blockId: number,
    private readonly runs: TextRun[],
    private readonly intent: Exclude<TextRunsMutationIntent, "generic">,
  ) {
    super();
  }

  do(): Patch[] {
    assertPropertyMutation(this.store, this.blockId, TEXT_RUNS, this.runs, this.intent);
    const before = this.store.snapshot(this.blockId);
    this.store.setProperty(this.blockId, TEXT_RUNS, this.runs);
    return [{ id: this.blockId, before, after: this.store.snapshot(this.blockId) }];
  }
}
