import type { ImageSource } from "../../block/block.types";
import { assertPropertyMutations } from "../../block/block-mutation-capabilities";
import type { BlockStore } from "../../block/block-store";
import { imageSourceValues, normalizeImageSource, readImageSource } from "../../block/image-source";
import type { Patch } from "../../history-manager";
import { PatchCommand } from "./patch-command";

export class ReplaceImageSourceCommand extends PatchCommand {
  hasChanges = false;

  constructor(
    private readonly store: BlockStore,
    private readonly blockId: number,
    private readonly source: ImageSource,
    private readonly fill = false,
  ) {
    super();
  }

  do(): Patch[] {
    const source = normalizeImageSource(this.source);
    if (
      JSON.stringify(readImageSource(this.store, this.blockId, this.fill)) ===
      JSON.stringify(source)
    ) {
      this.hasChanges = false;
      return [];
    }
    const writes = imageSourceValues(source, this.fill);
    assertPropertyMutations(this.store, this.blockId, writes);
    const before = this.store.snapshot(this.blockId);
    for (const [key, value] of writes) this.store.setProperty(this.blockId, key, value);
    this.hasChanges = true;
    return [{ id: this.blockId, before, after: this.store.snapshot(this.blockId) }];
  }
}
