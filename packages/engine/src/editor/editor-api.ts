import type { CursorType, EditMode, EditModeConfig } from "../editor-types";
import { EDIT_MODE_DEFAULTS } from "../editor-types";
import type { EngineCore } from "../engine-core";
import type { PageViewBounds, PageViewMode } from "../page-view";
import type { CropRect } from "../utils/crop-math";
import { EditorCropAPI } from "./editor-crop-api";
import { EditorCursor } from "./editor-cursor";
import { EditorHistory } from "./editor-history";
import { EditorPageView } from "./editor-page-view";
import { EditorViewport } from "./editor-viewport";

export class EditorAPI extends EditorCropAPI {
  // ── Sub-modules ────────────────────────────────────────
  #cursor: EditorCursor;
  #history: EditorHistory;
  #pageView: EditorPageView;
  #viewport: EditorViewport;
  #removeHistoryHook: () => void;

  // ── Edit-mode state (cross-cuts crop & cursor) ─────────
  #editMode: EditMode = "Transform";
  #editModeConfig: EditModeConfig = EDIT_MODE_DEFAULTS.Transform;
  #canvasInteractionEnabled = true;

  constructor(engine: EngineCore) {
    super(engine);
    this.#cursor = new EditorCursor(this.ctx);
    this.#history = new EditorHistory(this.ctx);
    this.#viewport = new EditorViewport(this.ctx);
    this.#pageView = new EditorPageView(this.ctx, {
      activeBlockId: () => this.imageFillCrop.getBlockId() ?? this.crop.getCropBlockId(),
      cancel: () => this.cancelCrop(),
    });

    // Auto-refresh the crop overlay after undo/redo so it reflects
    // restored rotation, flip, and page dimensions.
    this.#removeHistoryHook = engine.onHistoryChanged(() => {
      if (this.#editMode === "Crop") {
        this.crop.refreshCropOverlay();
      }
    });
  }

  getPageViewMode(): PageViewMode {
    return this.#pageView.getMode();
  }

  setPageViewMode(mode: PageViewMode): void {
    this.#pageView.setMode(mode);
  }

  setCanvasInteractionEnabled(enabled: boolean): void {
    if (this.#canvasInteractionEnabled === enabled) return;
    this.#canvasInteractionEnabled = enabled;
    this.ctx.renderer?.setInteractionEnabled?.(enabled);
    if (enabled) return;

    if (
      this.#editMode !== "Transform" ||
      this.getCropBlockId() !== null ||
      this.imageFillCrop.get() !== null
    )
      this.cancelCrop();
    this.ctx.block?.deselectAll();
    this.ctx.block?._clearGroupContext();
  }

  isCanvasInteractionEnabled(): boolean {
    return this.#canvasInteractionEnabled;
  }

  getPageViewBounds(pageId: number): PageViewBounds | null {
    return this.#pageView.getBounds(pageId);
  }

  /** @internal */
  _reconcilePageView(): void {
    this.#pageView.reconcile();
  }

  /** @internal */
  _prepareSceneReplacement(): void {
    this.#pageView.prepareSceneReplacement();
    if (this.#editMode !== "Transform") this.setEditMode("Transform");
  }

  /** @internal */
  _dispose(): void {
    this.#pageView.dispose();
    this.#removeHistoryHook();
  }

  setEditMode(mode: EditMode, opts?: { baseMode?: string; blockId?: number }): void {
    const prev = this.#editMode;

    // ── Tear down previous mode ──────────────────────
    if (prev !== mode) {
      this.#exitMode(prev);
    }

    // ── Apply new mode ───────────────────────────────
    this.#editMode = mode;

    const configKey = opts?.baseMode ?? mode;
    this.#editModeConfig = EDIT_MODE_DEFAULTS[configKey] ?? EDIT_MODE_DEFAULTS.Transform;

    // Reset cursor to mode default
    this.#cursor.setCursorType(this.#editModeConfig.defaultCursor);
    this.#cursor.setCursorRotation(0);

    // ── Enter new mode ───────────────────────────────
    this.#enterMode(mode, opts?.blockId);

    this.ctx.engine.emit("editMode:changed", { mode, previousMode: prev });
  }

  #enterMode(mode: EditMode, blockId?: number): void {
    if (mode === "Crop") {
      const targetId = blockId ?? (this.ctx.block?.findAllSelected() ?? [])[0] ?? null;
      if (targetId === null) return;
      if (this.getCropEditTarget(targetId) === "shape-image") {
        this.imageFillCrop.setup(targetId);
      } else {
        this.crop.setupCropOverlay(targetId);
      }
    }
  }

  #exitMode(mode: EditMode): void {
    if (mode === "Crop") {
      if (this.imageFillCrop.get()) this.imageFillCrop.teardown(false);
      else this.crop.teardownCropOverlay();
    }
  }

  getEditMode(): EditMode {
    return this.#editMode;
  }

  getEditModeConfig(): Readonly<EditModeConfig> {
    return this.#editModeConfig;
  }

  setCursorType(type: CursorType): void {
    this.#cursor.setCursorType(type);
  }
  getCursorType(): CursorType {
    return this.#cursor.getCursorType();
  }
  setCursorRotation(degrees: number): void {
    this.#cursor.setCursorRotation(degrees);
  }
  getCursorRotation(): number {
    return this.#cursor.getCursorRotation();
  }

  setTextCursorPositionInScreenSpace(x: number, y: number): void {
    this.#cursor.setTextCursorPositionInScreenSpace(x, y);
  }
  getTextCursorPositionInScreenSpaceX(): number {
    return this.#cursor.getTextCursorPositionInScreenSpaceX();
  }
  getTextCursorPositionInScreenSpaceY(): number {
    return this.#cursor.getTextCursorPositionInScreenSpaceY();
  }

  undo(): void {
    this.#history.undo();
  }
  redo(): void {
    this.#history.redo();
  }
  canUndo(): boolean {
    return this.#history.canUndo();
  }
  canRedo(): boolean {
    return this.#history.canRedo();
  }
  clearHistory(): void {
    this.#history.clearHistory();
  }

  setZoom(zoom: number, animate = false): void {
    this.#viewport.setZoom(zoom, animate);
  }
  getZoom(): number {
    return this.#viewport.getZoom();
  }
  zoomIn(step = 0.1): void {
    this.#viewport.zoomIn(step);
  }
  zoomOut(step = 0.1): void {
    this.#viewport.zoomOut(step);
  }
  resetZoom(): void {
    this.#viewport.resetZoom();
  }

  panTo(x: number, y: number): void {
    this.#viewport.panTo(x, y);
  }
  panBy(dx: number, dy: number): void {
    this.#viewport.panBy(dx, dy);
  }
  getPan(): { x: number; y: number } {
    return this.#viewport.getPan();
  }

  fitToScreen(padding = 24, animate = false): void {
    this.#viewport.fitToScreen(padding, animate);
  }
  fitToSelection(padding = 24, animate = false): void {
    this.#viewport.fitToSelection(padding, animate);
  }

  screenToWorld(pt: { x: number; y: number }) {
    return this.#viewport.screenToWorld(pt);
  }
  worldToScreen(pt: { x: number; y: number }) {
    return this.#viewport.worldToScreen(pt);
  }

  getSelectedBlockScreenRect(): { x: number; y: number; width: number; height: number } | null {
    return this.ctx.renderer?.getSelectedBlockScreenRect() ?? null;
  }

  getBlockScreenRect(
    blockId: number,
  ): { x: number; y: number; width: number; height: number } | null {
    return this.ctx.renderer?.getBlockScreenRect(blockId) ?? null;
  }

  /** @internal Full local-to-screen affine transform for DOM editing overlays. */
  _getBlockScreenTransform(
    blockId: number,
  ): { a: number; b: number; c: number; d: number; e: number; f: number } | null {
    return this.ctx.renderer?.getBlockScreenTransform?.(blockId) ?? null;
  }

  commitCrop(): CropRect | null {
    if (this.imageFillCrop.get()) {
      this.imageFillCrop.teardown(true);
      this.setEditMode("Transform");
      return null;
    }
    if (this.crop.getCropBlockId() === null) return null;
    const rect = this.ctx.renderer?.getCropRect() ?? null;
    this.setEditMode("Transform");
    return rect;
  }

  cancelCrop(): void {
    if (this.imageFillCrop.get()) this.imageFillCrop.teardown(false);
    else this.crop.teardownCropOverlay(false);
    this.setEditMode("Transform");
  }

  resetCrop(blockId?: number): void {
    this.crop.resetCrop(blockId);
    this.fitToScreen();
  }
}
