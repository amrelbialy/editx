import type { EngineCore } from "../engine-core";
import { assertImagePlaceholderCropAllowed } from "../image-placeholder-permissions";
import * as H from "./block-api-helpers";
import { assertPropertyMutations } from "./block-mutation-capabilities";
import {
  CROP_ASPECT_RATIO_LOCKED,
  CROP_ENABLED,
  CROP_FLIP_HORIZONTAL,
  CROP_FLIP_VERTICAL,
  CROP_HEIGHT,
  CROP_ROTATION,
  CROP_SCALE_RATIO,
  CROP_SCALE_X,
  CROP_SCALE_Y,
  CROP_WIDTH,
  CROP_X,
  CROP_Y,
  IMAGE_ORIGINAL_HEIGHT,
  IMAGE_ORIGINAL_WIDTH,
  PAGE_HEIGHT,
  PAGE_WIDTH,
} from "./property-keys";

/** Pure crop operations — scale, translation, flip, aspect ratio, reset. */
export class BlockCropAPI {
  #engine: EngineCore;

  /** @internal — callback wired by EditxEngine for crop overlay routing. */
  #applyCropRatioHandler: ((ratio: number | null) => any) | null = null;
  #applyCropDimensionsHandler: ((w: number, h: number) => any) | null = null;
  #getCropVisualDimensionsHandler: (() => { width: number; height: number } | null) | null = null;

  constructor(engine: EngineCore) {
    this.#engine = engine;
  }

  // ── Handler wiring (called by EditxEngine) ─────

  /** @internal */
  _setApplyCropRatioHandler(handler: (ratio: number | null) => any): void {
    this.#applyCropRatioHandler = handler;
  }

  /** @internal */
  _setApplyCropDimensionsHandler(handler: (w: number, h: number) => any): void {
    this.#applyCropDimensionsHandler = handler;
  }

  /** @internal */
  _setGetCropVisualDimensionsHandler(
    handler: () => { width: number; height: number } | null,
  ): void {
    this.#getCropVisualDimensionsHandler = handler;
  }

  // ── Crop queries ──────────────────────────────────

  hasCrop(id: number): boolean {
    return this.supportsCrop(id) && H.getBool(this.#engine, id, CROP_ENABLED);
  }

  supportsCrop(id: number): boolean {
    const type = this.#engine._getBlockStore().getType(id);
    return type === "image" || type === "page";
  }

  // ── Crop scale/translation ────────────────────────

  setCropScaleX(id: number, scaleX: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setFloat(this.#engine, id, CROP_SCALE_X, scaleX);
  }
  getCropScaleX(id: number): number {
    return H.getFloat(this.#engine, id, CROP_SCALE_X);
  }

  setCropScaleY(id: number, scaleY: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setFloat(this.#engine, id, CROP_SCALE_Y, scaleY);
  }
  getCropScaleY(id: number): number {
    return H.getFloat(this.#engine, id, CROP_SCALE_Y);
  }

  setCropRotation(id: number, rotation: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setFloat(this.#engine, id, CROP_ROTATION, rotation);
  }
  getCropRotation(id: number): number {
    return H.getFloat(this.#engine, id, CROP_ROTATION);
  }

  setCropScaleRatio(id: number, scaleRatio: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setFloat(this.#engine, id, CROP_SCALE_RATIO, scaleRatio);
  }
  getCropScaleRatio(id: number): number {
    return H.getFloat(this.#engine, id, CROP_SCALE_RATIO);
  }

  setCropTranslationX(id: number, translationX: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setFloat(this.#engine, id, CROP_X, translationX);
  }
  getCropTranslationX(id: number): number {
    return H.getFloat(this.#engine, id, CROP_X);
  }

  setCropTranslationY(id: number, translationY: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setFloat(this.#engine, id, CROP_Y, translationY);
  }
  getCropTranslationY(id: number): number {
    return H.getFloat(this.#engine, id, CROP_Y);
  }

  // ── Crop flip & aspect ratio ──────────────────────

  flipCropHorizontal(id: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setBool(
      this.#engine,
      id,
      CROP_FLIP_HORIZONTAL,
      !H.getBool(this.#engine, id, CROP_FLIP_HORIZONTAL),
    );
  }
  isCropFlippedHorizontal(id: number): boolean {
    return H.getBool(this.#engine, id, CROP_FLIP_HORIZONTAL);
  }

  flipCropVertical(id: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setBool(
      this.#engine,
      id,
      CROP_FLIP_VERTICAL,
      !H.getBool(this.#engine, id, CROP_FLIP_VERTICAL),
    );
  }
  isCropFlippedVertical(id: number): boolean {
    return H.getBool(this.#engine, id, CROP_FLIP_VERTICAL);
  }

  isCropAspectRatioLocked(id: number): boolean {
    return H.getBool(this.#engine, id, CROP_ASPECT_RATIO_LOCKED);
  }
  setCropAspectRatioLocked(id: number, locked: boolean): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    H.setBool(this.#engine, id, CROP_ASPECT_RATIO_LOCKED, locked);
  }

  // ── Complex crop operations ───────────────────────

  /** Resets crop to defaults. For page blocks, restores PAGE_WIDTH/HEIGHT. Single undo batch. */
  resetCrop(id: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    const writes: Array<readonly [string, number | boolean]> = [
      [CROP_X, 0],
      [CROP_Y, 0],
      [CROP_WIDTH, 0],
      [CROP_HEIGHT, 0],
      [CROP_ENABLED, false],
      [CROP_SCALE_X, 1],
      [CROP_SCALE_Y, 1],
      [CROP_ROTATION, 0],
      [CROP_SCALE_RATIO, 1],
      [CROP_FLIP_HORIZONTAL, false],
      [CROP_FLIP_VERTICAL, false],
      [CROP_ASPECT_RATIO_LOCKED, false],
    ];
    const blockType = this.#engine._getBlockStore().getType(id);
    if (blockType === "page") {
      const origW = H.getFloat(this.#engine, id, IMAGE_ORIGINAL_WIDTH);
      const origH = H.getFloat(this.#engine, id, IMAGE_ORIGINAL_HEIGHT);
      if (origW > 0 && origH > 0) writes.push([PAGE_WIDTH, origW], [PAGE_HEIGHT, origH]);
    }
    assertPropertyMutations(this.#engine._getBlockStore(), id, writes);
    this.#engine.beginBatch();
    H.setFloat(this.#engine, id, CROP_X, 0);
    H.setFloat(this.#engine, id, CROP_Y, 0);
    H.setFloat(this.#engine, id, CROP_WIDTH, 0);
    H.setFloat(this.#engine, id, CROP_HEIGHT, 0);
    H.setBool(this.#engine, id, CROP_ENABLED, false);
    H.setFloat(this.#engine, id, CROP_SCALE_X, 1);
    H.setFloat(this.#engine, id, CROP_SCALE_Y, 1);
    H.setFloat(this.#engine, id, CROP_ROTATION, 0);
    H.setFloat(this.#engine, id, CROP_SCALE_RATIO, 1);
    H.setBool(this.#engine, id, CROP_FLIP_HORIZONTAL, false);
    H.setBool(this.#engine, id, CROP_FLIP_VERTICAL, false);
    H.setBool(this.#engine, id, CROP_ASPECT_RATIO_LOCKED, false);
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

  applyCropRatio(_id: number, ratio: number | null): void {
    assertImagePlaceholderCropAllowed(this.#engine, _id);
    this.#applyCropRatioHandler?.(ratio);
  }

  applyCropDimensions(_id: number, width: number, height: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, _id);
    this.#applyCropDimensionsHandler?.(width, height);
  }

  getCropVisualDimensions(_id: number): { width: number; height: number } | null {
    return this.#getCropVisualDimensionsHandler?.() ?? null;
  }

  adjustCropToFillFrame(id: number): void {
    assertImagePlaceholderCropAllowed(this.#engine, id);
    const w = H.getFloat(this.#engine, id, "transform/size/width");
    const h = H.getFloat(this.#engine, id, "transform/size/height");
    assertPropertyMutations(this.#engine._getBlockStore(), id, [
      [CROP_X, 0],
      [CROP_Y, 0],
      [CROP_WIDTH, w],
      [CROP_HEIGHT, h],
      [CROP_ENABLED, true],
    ]);
    this.#engine.beginBatch();
    H.setFloat(this.#engine, id, CROP_X, 0);
    H.setFloat(this.#engine, id, CROP_Y, 0);
    H.setFloat(this.#engine, id, CROP_WIDTH, w);
    H.setFloat(this.#engine, id, CROP_HEIGHT, h);
    H.setBool(this.#engine, id, CROP_ENABLED, true);
    this.#engine.endBatch();
  }
}
