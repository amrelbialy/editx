import type { BlockStore } from "../../block/block-store";
import type { Patch } from "../../history-manager";
import { PatchCommand } from "./patch-command";

export class SetShapeCommand extends PatchCommand {
  #store: BlockStore;
  #blockId: number;
  #shapeId: number;

  constructor(store: BlockStore, blockId: number, shapeId: number) {
    super();
    this.#store = store;
    this.#blockId = blockId;
    this.#shapeId = shapeId;
  }

  do(): Patch[] {
    if (this.#store.getShape(this.#blockId) !== this.#shapeId) {
      assertCapability(this.#store, this.#blockId, "styleEditable");
    }
    const blockBefore = this.#store.snapshot(this.#blockId);

    this.#store.setShape(this.#blockId, this.#shapeId);

    const blockAfter = this.#store.snapshot(this.#blockId);

    return [{ id: this.#blockId, before: blockBefore, after: blockAfter }];
  }
}

import { assertCapability } from "../../block/block-capabilities";
