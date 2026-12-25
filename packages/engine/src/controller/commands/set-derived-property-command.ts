import type { PropertyValue } from "../../block/block.types";
import type { BlockStore } from "../../block/block-store";
import type { Patch } from "../../history-manager";
import { PatchCommand } from "./patch-command";

/** Renderer-only persisted geometry write. Deliberately not exported from the command barrel. */
export class SetDerivedPropertyCommand extends PatchCommand {
  constructor(
    private readonly store: BlockStore,
    private readonly blockId: number,
    private readonly key: string,
    private readonly value: PropertyValue,
  ) {
    super();
  }

  do(): Patch[] {
    const before = this.store.snapshot(this.blockId);
    this.store.setProperty(this.blockId, this.key, this.value);
    return [{ id: this.blockId, before, after: this.store.snapshot(this.blockId) }];
  }
}
