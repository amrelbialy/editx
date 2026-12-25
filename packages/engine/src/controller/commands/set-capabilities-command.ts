import {
  assertCapabilityUpdate,
  BLOCK_CAPABILITIES,
  type BlockCapabilitiesUpdate,
  capabilityKey,
} from "../../block/block-capabilities";
import type { BlockStore } from "../../block/block-store";
import type { Patch } from "../../history-manager";
import { PatchCommand } from "./patch-command";

export class SetCapabilitiesCommand extends PatchCommand {
  #changed = false;
  constructor(
    private readonly store: BlockStore,
    private readonly blockId: number,
    private readonly update: Readonly<BlockCapabilitiesUpdate>,
  ) {
    super();
  }

  do(): Patch[] {
    assertCapabilityUpdate(this.update);
    const before = this.store.snapshot(this.blockId);
    if (!before) return [];
    const properties = { ...before.properties };
    for (const capability of BLOCK_CAPABILITIES) {
      const value = this.update[capability];
      if (value === undefined) continue;
      const key = capabilityKey(capability);
      if (value) delete properties[key];
      else properties[key] = false;
    }
    const changed = BLOCK_CAPABILITIES.some(
      (capability) =>
        before.properties[capabilityKey(capability)] !== properties[capabilityKey(capability)],
    );
    if (!changed) return [];
    this.#changed = true;
    this.store.restore({ ...before, properties });
    return [{ id: this.blockId, before, after: this.store.snapshot(this.blockId) }];
  }

  get hasChanges(): boolean {
    return this.#changed;
  }
}
