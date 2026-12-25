import type { PropertyValue } from "../../block/block.types";
import { assertCapability, type BlockCapability } from "../../block/block-capabilities";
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
    const capability = transformCapability(this.#key);
    if (capability && this.#store.getProperty(this.#blockId, this.#key) !== this.#value) {
      assertCapability(this.#store, this.#blockId, capability);
    }
    const before = this.#store.snapshot(this.#blockId);
    this.#store.setProperty(this.#blockId, this.#key, this.#value);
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

function transformCapability(key: string): BlockCapability | null {
  if (key === "transform/position/x" || key === "transform/position/y") return "movable";
  if (key === "transform/size/width" || key === "transform/size/height") return "resizable";
  if (key === "transform/rotation") return "rotatable";
  return null;
}
