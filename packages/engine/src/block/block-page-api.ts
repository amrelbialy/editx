import { ReplaceImageSourceCommand } from "../controller/commands";
import type { EngineCore } from "../engine-core";
import { assertUnboundImageSourceChange } from "../image-binding-operations";
import { setPageProperties } from "../page-properties-api";
import { normalizeRotation } from "../utils/rotation-math";
import type { Color, ImageSource } from "./block.types";
import * as H from "./block-api-helpers";
import { assertPropertyMutations } from "./block-mutation-capabilities";
import { readImageSource } from "./image-source";
import {
  CROP_FLIP_HORIZONTAL,
  CROP_FLIP_VERTICAL,
  FILL_COLOR,
  IMAGE_ORIGINAL_HEIGHT,
  IMAGE_ORIGINAL_WIDTH,
  IMAGE_ROTATION,
  IMAGE_SRC,
  PAGE_HEIGHT,
  PAGE_MARGIN_BOTTOM,
  PAGE_MARGIN_ENABLED,
  PAGE_MARGIN_LEFT,
  PAGE_MARGIN_RIGHT,
  PAGE_MARGIN_TOP,
  PAGE_WIDTH,
} from "./property-keys";

/** Page convenience methods and image rotation/flip. */
export class BlockPageAPI {
  #engine: EngineCore;

  constructor(engine: EngineCore) {
    this.#engine = engine;
  }

  // ── Page dimensions ───────────────────────────────

  setPageDimensions(id: number, width: number, height: number): void {
    setPageProperties(this.#engine, id, { width, height });
  }

  getPageDimensions(id: number): { width: number; height: number } {
    return {
      width: H.getFloat(this.#engine, id, PAGE_WIDTH) || 1080,
      height: H.getFloat(this.#engine, id, PAGE_HEIGHT) || 1080,
    };
  }

  // ── Page image source ─────────────────────────────

  setPageImageSrc(id: number, src: string): void {
    this.setImageSource(id, src ? { type: "url", url: src } : { type: "none" });
  }
  getPageImageSrc(id: number): string {
    return H.getString(this.#engine, id, IMAGE_SRC);
  }

  setImageSource(id: number, source: ImageSource): void {
    assertUnboundImageSourceChange(this.#engine, id, source, false);
    const command = new ReplaceImageSourceCommand(this.#engine._getBlockStore(), id, source);
    this.#engine.exec(command);
    if (command.hasChanges) {
      this.#engine._deferNotification(() => this.#engine.emit("block:stateChanged", [id]));
    }
  }

  getImageSource(id: number): ImageSource {
    return readImageSource(this.#engine._getBlockStore(), id);
  }

  setPageImageOriginalDimensions(id: number, width: number, height: number): void {
    assertPropertyMutations(this.#engine._getBlockStore(), id, [
      [IMAGE_ORIGINAL_WIDTH, width],
      [IMAGE_ORIGINAL_HEIGHT, height],
    ]);
    this.#engine.beginBatch();
    H.setFloat(this.#engine, id, IMAGE_ORIGINAL_WIDTH, width);
    H.setFloat(this.#engine, id, IMAGE_ORIGINAL_HEIGHT, height);
    this.#engine.endBatch();
  }

  getPageImageOriginalDimensions(id: number): { width: number; height: number } {
    return {
      width: H.getFloat(this.#engine, id, IMAGE_ORIGINAL_WIDTH),
      height: H.getFloat(this.#engine, id, IMAGE_ORIGINAL_HEIGHT),
    };
  }

  // ── Page fill color ───────────────────────────────

  setPageFillColor(id: number, color: Color): void {
    H.setColor(this.#engine, id, FILL_COLOR, color);
  }
  getPageFillColor(id: number): Color {
    return H.getColor(this.#engine, id, FILL_COLOR);
  }

  // ── Page margins ──────────────────────────────────

  setPageMarginsEnabled(id: number, enabled: boolean): void {
    H.setBool(this.#engine, id, PAGE_MARGIN_ENABLED, enabled);
  }
  isPageMarginsEnabled(id: number): boolean {
    return H.getBool(this.#engine, id, PAGE_MARGIN_ENABLED);
  }

  setPageMargins(id: number, top: number, right: number, bottom: number, left: number): void {
    assertPropertyMutations(this.#engine._getBlockStore(), id, [
      [PAGE_MARGIN_ENABLED, true],
      [PAGE_MARGIN_TOP, top],
      [PAGE_MARGIN_RIGHT, right],
      [PAGE_MARGIN_BOTTOM, bottom],
      [PAGE_MARGIN_LEFT, left],
    ]);
    this.#engine.beginBatch();
    H.setBool(this.#engine, id, PAGE_MARGIN_ENABLED, true);
    H.setFloat(this.#engine, id, PAGE_MARGIN_TOP, top);
    H.setFloat(this.#engine, id, PAGE_MARGIN_RIGHT, right);
    H.setFloat(this.#engine, id, PAGE_MARGIN_BOTTOM, bottom);
    H.setFloat(this.#engine, id, PAGE_MARGIN_LEFT, left);
    this.#engine.endBatch();
  }

  getPageMargins(id: number): { top: number; right: number; bottom: number; left: number } {
    return {
      top: H.getFloat(this.#engine, id, PAGE_MARGIN_TOP),
      right: H.getFloat(this.#engine, id, PAGE_MARGIN_RIGHT),
      bottom: H.getFloat(this.#engine, id, PAGE_MARGIN_BOTTOM),
      left: H.getFloat(this.#engine, id, PAGE_MARGIN_LEFT),
    };
  }

  // ── Image rotation & flip ─────────────────────────

  setImageRotation(id: number, angleDeg: number): void {
    const clamped = Math.max(-180, Math.min(180, angleDeg));
    H.setFloat(this.#engine, id, IMAGE_ROTATION, clamped);
  }

  getImageRotation(id: number): number {
    return H.getFloat(this.#engine, id, IMAGE_ROTATION);
  }

  rotateClockwise(id: number): void {
    const current = H.getFloat(this.#engine, id, IMAGE_ROTATION);
    const newAngle = normalizeRotation(current + 90);
    this.#assertRotationWrites(id, newAngle);
    this.#engine.beginBatch();
    H.setFloat(this.#engine, id, IMAGE_ROTATION, newAngle);
    const blockType = this.#engine._getBlockStore().getType(id);
    if (blockType === "page") {
      const pageW = H.getFloat(this.#engine, id, PAGE_WIDTH);
      const pageH = H.getFloat(this.#engine, id, PAGE_HEIGHT);
      H.setFloat(this.#engine, id, PAGE_WIDTH, pageH);
      H.setFloat(this.#engine, id, PAGE_HEIGHT, pageW);
    }
    this.#engine.endBatch();
  }

  rotateCounterClockwise(id: number): void {
    const current = H.getFloat(this.#engine, id, IMAGE_ROTATION);
    const newAngle = normalizeRotation(current - 90);
    this.#assertRotationWrites(id, newAngle);
    this.#engine.beginBatch();
    H.setFloat(this.#engine, id, IMAGE_ROTATION, newAngle);
    const blockType = this.#engine._getBlockStore().getType(id);
    if (blockType === "page") {
      const pageW = H.getFloat(this.#engine, id, PAGE_WIDTH);
      const pageH = H.getFloat(this.#engine, id, PAGE_HEIGHT);
      H.setFloat(this.#engine, id, PAGE_WIDTH, pageH);
      H.setFloat(this.#engine, id, PAGE_HEIGHT, pageW);
    }
    this.#engine.endBatch();
  }

  resetRotationAndFlip(id: number): void {
    const writes: Array<readonly [string, number | boolean]> = [
      [IMAGE_ROTATION, 0],
      [CROP_FLIP_HORIZONTAL, false],
      [CROP_FLIP_VERTICAL, false],
    ];
    const blockType = this.#engine._getBlockStore().getType(id);
    if (blockType === "page") {
      const origW = H.getFloat(this.#engine, id, IMAGE_ORIGINAL_WIDTH);
      const origH = H.getFloat(this.#engine, id, IMAGE_ORIGINAL_HEIGHT);
      if (origW > 0 && origH > 0) writes.push([PAGE_WIDTH, origW], [PAGE_HEIGHT, origH]);
    }
    assertPropertyMutations(this.#engine._getBlockStore(), id, writes);
    this.#engine.beginBatch();
    H.setFloat(this.#engine, id, IMAGE_ROTATION, 0);
    H.setBool(this.#engine, id, CROP_FLIP_HORIZONTAL, false);
    H.setBool(this.#engine, id, CROP_FLIP_VERTICAL, false);
    if (blockType === "page") {
      const origW = H.getFloat(this.#engine, id, IMAGE_ORIGINAL_WIDTH);
      const origH = H.getFloat(this.#engine, id, IMAGE_ORIGINAL_HEIGHT);
      if (origW > 0 && origH > 0) {
        H.setFloat(this.#engine, id, PAGE_WIDTH, origW);
        H.setFloat(this.#engine, id, PAGE_HEIGHT, origH);
      }
    }
    this.#engine.endBatch();
  }

  #assertRotationWrites(id: number, angle: number): void {
    const writes: Array<readonly [string, number]> = [[IMAGE_ROTATION, angle]];
    if (this.#engine._getBlockStore().getType(id) === "page") {
      writes.push(
        [PAGE_WIDTH, H.getFloat(this.#engine, id, PAGE_HEIGHT)],
        [PAGE_HEIGHT, H.getFloat(this.#engine, id, PAGE_WIDTH)],
      );
    }
    assertPropertyMutations(this.#engine._getBlockStore(), id, writes);
  }
}
