import type { ImageSource, PropertyValue } from "../../block/block.types";
import { assertPropertyMutations } from "../../block/block-mutation-capabilities";
import type { BlockStore } from "../../block/block-store";
import { imageSourceValues, normalizeImageSource, readImageSource } from "../../block/image-source";
import {
  CROP_ENABLED,
  CROP_HEIGHT,
  CROP_WIDTH,
  CROP_X,
  CROP_Y,
  FILL_IMAGE_OFFSET_X,
  FILL_IMAGE_OFFSET_Y,
  FILL_IMAGE_SCALE,
} from "../../block/property-keys";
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
    const writes: Array<readonly [string, PropertyValue]> = [
      ...imageSourceValues(source, this.fill),
      ...(this.fill
        ? ([
            [FILL_IMAGE_OFFSET_X, 0],
            [FILL_IMAGE_OFFSET_Y, 0],
            [FILL_IMAGE_SCALE, 1],
          ] as const)
        : ([
            [CROP_ENABLED, false],
            [CROP_X, 0],
            [CROP_Y, 0],
            [CROP_WIDTH, 0],
            [CROP_HEIGHT, 0],
          ] as const)),
    ];
    assertPropertyMutations(this.store, this.blockId, imageSourceValues(source, this.fill));
    const before = this.store.snapshot(this.blockId);
    for (const [key, value] of writes) this.store.setProperty(this.blockId, key, value);
    this.hasChanges = true;
    return [{ id: this.blockId, before, after: this.store.snapshot(this.blockId) }];
  }
}
