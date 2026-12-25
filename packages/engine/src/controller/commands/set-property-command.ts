import type { PropertyValue } from "../../block/block.types";
import { capabilityKey, isBlockCapability } from "../../block/block-capabilities";
import { assertPropertyMutation } from "../../block/block-mutation-capabilities";
import type { BlockStore } from "../../block/block-store";
import type { Patch } from "../../history-manager";
import { PatchCommand } from "./patch-command";

export class SetPropertyCommand extends PatchCommand {
  #store: BlockStore;
  #blockId: number;
  #key: string;
  #value: PropertyValue;

  constructor(store: BlockStore, blockId: number, key: string, value: PropertyValue) {
    super();
    this.#store = store;
    this.#blockId = blockId;
    this.#key = key;
    this.#value = value;
  }

  do(): Patch[] {
    assertPropertyMutation(this.#store, this.#blockId, this.#key, this.#value);
    const before = this.#store.snapshot(this.#blockId);
    const capability = this.#key.startsWith("capability/")
      ? this.#key.slice("capability/".length)
      : "";
    if (isBlockCapability(capability) && this.#value === true && before) {
      const properties = { ...before.properties };
      delete properties[capabilityKey(capability)];
      this.#store.restore({ ...before, properties });
    } else {
      this.#store.setProperty(this.#blockId, this.#key, this.#value);
    }
    const after = this.#store.snapshot(this.#blockId);
    return [
      {
        id: this.#blockId,
        before,
        after,
      },
    ];
  }
}
