import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import { BlockAPI } from "./block/block-api";
import {
  CROP_ENABLED,
  CROP_FLIP_HORIZONTAL,
  CROP_FLIP_VERTICAL,
  CROP_HEIGHT,
  CROP_WIDTH,
  CROP_X,
  CROP_Y,
  IMAGE_ORIGINAL_HEIGHT,
  IMAGE_ORIGINAL_WIDTH,
  IMAGE_ROTATION,
  IMAGE_SRC,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  POSITION_X,
  POSITION_Y,
  SIZE_HEIGHT,
  SIZE_WIDTH,
} from "./block/property-keys";
import { CreateBlockCommand } from "./controller/commands";
import { EditorAPI } from "./editor/editor-api";
import { EditxEngine } from "./editx-engine";
import type { RendererAdapter } from "./render-adapter";

describe("EditorAPI — Edit Mode Management", () => {
  let engine: EditxEngine;
  let editor: EditorAPI;
  let block: BlockAPI;
  let renderer: RendererAdapter;

  beforeEach(() => {
    renderer = createMockRenderer();
    engine = new EditxEngine({ renderer });
    block = new BlockAPI(engine);
    editor = new EditorAPI(engine);
    editor._setBlockAPI(block);
  });

  // ── setEditMode / getEditMode ────────────────────────

  describe("setEditMode / getEditMode", () => {
    it("defaults to Transform mode", () => {
      expect(editor.getEditMode()).toBe("Transform");
    });

    it("sets and gets a built-in mode", () => {
      editor.setEditMode("Crop");
      expect(editor.getEditMode()).toBe("Crop");
    });

    it("sets and gets Text mode", () => {
      editor.setEditMode("Text");
      expect(editor.getEditMode()).toBe("Text");
    });

    it("sets and gets Playback mode", () => {
      editor.setEditMode("Playback");
      expect(editor.getEditMode()).toBe("Playback");
    });

    it("sets and gets Trim mode", () => {
      editor.setEditMode("Trim");
      expect(editor.getEditMode()).toBe("Trim");
    });

    it("accepts custom mode strings", () => {
      editor.setEditMode("MyCustomMode");
      expect(editor.getEditMode()).toBe("MyCustomMode");
    });

    it("custom mode with base inherits config from base", () => {
      editor.setEditMode("CustomCrop", { baseMode: "Crop" });
      expect(editor.getEditMode()).toBe("CustomCrop");

      const config = editor.getEditModeConfig();
      expect(config.defaultCursor).toBe("crosshair");
      expect(config.showTransformer).toBe(false);
    });

    it("custom mode without base falls back to Transform config", () => {
      editor.setEditMode("UnknownMode");
      const config = editor.getEditModeConfig();
      expect(config.defaultCursor).toBe("default");
      expect(config.showTransformer).toBe(true);
    });

    it("switching modes back and forth works", () => {
      editor.setEditMode("Crop");
      editor.setEditMode("Transform");
      expect(editor.getEditMode()).toBe("Transform");

      editor.setEditMode("Text");
      editor.setEditMode("Crop");
      expect(editor.getEditMode()).toBe("Crop");
    });
  });

  // ── Mode config ──────────────────────────────────────

  describe("getEditModeConfig", () => {
    it("Transform config enables transformer and selection", () => {
      editor.setEditMode("Transform");
      const config = editor.getEditModeConfig();
      expect(config).toEqual({
        defaultCursor: "default",
        showTransformer: true,
        blocksSelectable: true,
        blocksDraggable: true,
      });
    });

    it("Crop config disables transformer and selection", () => {
      editor.setEditMode("Crop");
      const config = editor.getEditModeConfig();
      expect(config).toEqual({
        defaultCursor: "crosshair",
        showTransformer: false,
        blocksSelectable: false,
        blocksDraggable: false,
      });
    });

    it("Text config uses text cursor", () => {
      editor.setEditMode("Text");
      const config = editor.getEditModeConfig();
      expect(config.defaultCursor).toBe("text");
    });

    it("Trim config uses col-resize cursor", () => {
      editor.setEditMode("Trim");
      const config = editor.getEditModeConfig();
      expect(config.defaultCursor).toBe("col-resize");
    });
  });

  // ── Cursor ───────────────────────────────────────────

  describe("getCursorType", () => {
    it('defaults to "default" in Transform mode', () => {
      expect(editor.getCursorType()).toBe("default");
    });

    it("changes to mode default cursor on setEditMode", () => {
      editor.setEditMode("Crop");
      expect(editor.getCursorType()).toBe("crosshair");

      editor.setEditMode("Text");
      expect(editor.getCursorType()).toBe("text");
    });

    it("updates renderer cursor when mode changes", () => {
      editor.setEditMode("Crop");
      expect(renderer.setCursor).toHaveBeenCalledWith("crosshair");
    });
  });

  describe("getCursorRotation", () => {
    it("defaults to 0", () => {
      expect(editor.getCursorRotation()).toBe(0);
    });

    it("resets to 0 when mode changes", () => {
      editor.setCursorRotation(45);
      expect(editor.getCursorRotation()).toBe(45);

      editor.setEditMode("Crop");
      expect(editor.getCursorRotation()).toBe(0);
    });
  });

  // ── Text cursor position ─────────────────────────────

  describe("text cursor screen position", () => {
    it("defaults to (0, 0)", () => {
      expect(editor.getTextCursorPositionInScreenSpaceX()).toBe(0);
      expect(editor.getTextCursorPositionInScreenSpaceY()).toBe(0);
    });

    it("returns values set on the editor", () => {
      editor.setTextCursorPositionInScreenSpace(120, 340);
      expect(editor.getTextCursorPositionInScreenSpaceX()).toBe(120);
      expect(editor.getTextCursorPositionInScreenSpaceY()).toBe(340);
    });
  });

  // ── Events ───────────────────────────────────────────

  describe("editMode:changed event", () => {
    it("fires when mode changes", () => {
      const handler = vi.fn();
      engine.on("editMode:changed", handler);

      editor.setEditMode("Crop");

      expect(handler).toHaveBeenCalledWith({
        mode: "Crop",
        previousMode: "Transform",
      });
    });

    it("fires with correct previous mode on successive changes", () => {
      const handler = vi.fn();
      engine.on("editMode:changed", handler);

      editor.setEditMode("Crop");
      editor.setEditMode("Text");

      expect(handler).toHaveBeenCalledTimes(2);
      expect(handler.mock.calls[1][0]).toEqual({
        mode: "Text",
        previousMode: "Crop",
      });
    });

    it("fires even when setting the same mode again", () => {
      const handler = vi.fn();
      engine.on("editMode:changed", handler);

      editor.setEditMode("Crop");
      editor.setEditMode("Crop");

      expect(handler).toHaveBeenCalledTimes(2);
    });
  });

  // ── Crop mode integration ────────────────────────────

  describe("Crop mode via setEditMode", () => {
    it("shows crop overlay when entering Crop with selected block", () => {
      const store = engine._getBlockStore();
      const cmd = new CreateBlockCommand(store, "image");
      engine.exec(cmd);
      const blockId = cmd.getCreatedId()!;
      store.setProperty(blockId, SIZE_WIDTH, 200);
      store.setProperty(blockId, SIZE_HEIGHT, 100);

      block.select(blockId);
      editor.setEditMode("Crop");

      expect(renderer.showCropOverlay).toHaveBeenCalledWith(
        blockId,
        { x: 0, y: 0, width: 200, height: 100 },
        undefined,
        { rotation: 0, flipH: false, flipV: false, sourceWidth: 200, sourceHeight: 100 },
      );
    });

    it("uses first selected block when blockId not provided", () => {
      const store = engine._getBlockStore();
      const cmd = new CreateBlockCommand(store, "image");
      engine.exec(cmd);
      const blockId = cmd.getCreatedId()!;
      store.setProperty(blockId, SIZE_WIDTH, 300);
      store.setProperty(blockId, SIZE_HEIGHT, 150);

      block.select(blockId);
      editor.setEditMode("Crop");

      expect(renderer.showCropOverlay).toHaveBeenCalled();
    });

    it("hides crop overlay when leaving Crop mode", () => {
      const store = engine._getBlockStore();
      const cmd = new CreateBlockCommand(store, "image");
      engine.exec(cmd);
      const blockId = cmd.getCreatedId()!;

      block.select(blockId);
      editor.setEditMode("Crop");
      vi.mocked(renderer.hideCropOverlay).mockClear();

      editor.setEditMode("Transform");

      expect(renderer.hideCropOverlay).toHaveBeenCalled();
    });

    it("auto-commits crop properties when exiting Crop mode", () => {
      const store = engine._getBlockStore();
      const cmd = new CreateBlockCommand(store, "image");
      engine.exec(cmd);
      const blockId = cmd.getCreatedId()!;

      block.select(blockId);
      editor.setEditMode("Crop");

      const cropRect = { x: 10, y: 20, width: 80, height: 60 };
      vi.mocked(renderer.getCropRect).mockReturnValue(cropRect);

      // Exit crop mode — should auto-commit
      editor.setEditMode("Transform");

      expect(store.getBool(blockId, CROP_ENABLED)).toBe(true);
      expect(store.getFloat(blockId, CROP_X)).toBe(10);
      expect(store.getFloat(blockId, CROP_Y)).toBe(20);
      expect(store.getFloat(blockId, CROP_WIDTH)).toBe(80);
      expect(store.getFloat(blockId, CROP_HEIGHT)).toBe(60);
      expect(editor.getEditMode()).toBe("Transform");
    });

    it("cancel = exit + undo discards the auto-committed crop", () => {
      const store = engine._getBlockStore();
      const cmd = new CreateBlockCommand(store, "image");
      engine.exec(cmd);
      const blockId = cmd.getCreatedId()!;

      block.select(blockId);
      editor.setEditMode("Crop");

      const cropRect = { x: 10, y: 20, width: 80, height: 60 };
      vi.mocked(renderer.getCropRect).mockReturnValue(cropRect);

      // Exit crop mode (auto-commits), then undo
      editor.setEditMode("Transform");
      editor.undo();

      // Properties should be back to defaults
      expect(store.getBool(blockId, CROP_ENABLED)).toBe(false);
      expect(store.getFloat(blockId, CROP_X)).toBe(0);
      expect(store.getFloat(blockId, CROP_WIDTH)).toBe(0);
    });

    it("disables canvas manipulation and clears selection without changing document history", () => {
      const image = block.create("image");
      block.select(image);
      const canUndo = engine.canUndo();

      editor.setCanvasInteractionEnabled(false);

      expect(editor.isCanvasInteractionEnabled()).toBe(false);
      expect(renderer.setInteractionEnabled).toHaveBeenCalledWith(false);
      expect(block.findAllSelected()).toEqual([]);
      expect(engine.canUndo()).toBe(canUndo);

      editor.setCanvasInteractionEnabled(true);
      expect(editor.isCanvasInteractionEnabled()).toBe(true);
      expect(renderer.setInteractionEnabled).toHaveBeenLastCalledWith(true);
    });
  });
});

describe("EditorAPI — existing API still works", () => {
  let engine: EditxEngine;
  let editor: EditorAPI;
  let renderer: RendererAdapter;

  beforeEach(() => {
    renderer = createMockRenderer();
    engine = new EditxEngine({ renderer });
    editor = new EditorAPI(engine);
  });

  it("undo/redo delegates work", () => {
    expect(editor.canUndo()).toBe(false);
    expect(editor.canRedo()).toBe(false);
  });

  // Selection tests now live in block-api.test.ts (selection owned by BlockAPI)

  it("zoom delegates work", () => {
    editor.setZoom(2);
    expect(renderer.setZoom).toHaveBeenCalledWith(2, false);
  });

  it("pan delegates work", () => {
    editor.panTo(10, 20);
    expect(renderer.panTo).toHaveBeenCalledWith(10, 20);
  });
});

describe("EditorAPI — Block Lifecycle crop (page resize)", () => {
  let engine: EditxEngine;
  let editor: EditorAPI;
  let block: BlockAPI;
  let renderer: RendererAdapter;

  /** Helper: create a page block with an image and original dimensions. */
  function createPageWithImage(w: number, h: number) {
    const store = engine._getBlockStore();
    const cmd = new CreateBlockCommand(store, "page");
    engine.exec(cmd);
    const id = cmd.getCreatedId()!;
    store.setProperty(id, PAGE_WIDTH, w);
    store.setProperty(id, PAGE_HEIGHT, h);
    store.setProperty(id, IMAGE_SRC, "test.png");
    store.setProperty(id, IMAGE_ORIGINAL_WIDTH, w);
    store.setProperty(id, IMAGE_ORIGINAL_HEIGHT, h);
    return id;
  }

  beforeEach(() => {
    renderer = createMockRenderer();
    engine = new EditxEngine({ renderer });
    block = new BlockAPI(engine);
    editor = new EditorAPI(engine);
    editor._setBlockAPI(block);
    // Wire up crop ratio handler (same as EditxEngine does)
    block._setApplyCropRatioHandler((ratio) => editor._getCrop().applyCropRatio(ratio));
  });

  it("auto-commit on exit mode resizes page to crop dimensions", () => {
    const pageId = createPageWithImage(1920, 1080);
    block.select(pageId);
    editor.setEditMode("Crop");

    const cropRect = { x: 100, y: 50, width: 960, height: 540 };
    vi.mocked(renderer.getCropRect).mockReturnValue(cropRect);

    // Exit crop mode — auto-commits
    editor.setEditMode("Transform");

    const store = engine._getBlockStore();
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(960);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(540);
    expect(store.getFloat(pageId, CROP_X)).toBe(100);
    expect(store.getFloat(pageId, CROP_Y)).toBe(50);
    expect(store.getFloat(pageId, CROP_WIDTH)).toBe(960);
    expect(store.getFloat(pageId, CROP_HEIGHT)).toBe(540);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(true);
  });

  it("auto-commit does NOT resize non-page blocks", () => {
    const store = engine._getBlockStore();
    const cmd = new CreateBlockCommand(store, "image");
    engine.exec(cmd);
    const imgId = cmd.getCreatedId()!;
    store.setProperty(imgId, SIZE_WIDTH, 800);
    store.setProperty(imgId, SIZE_HEIGHT, 600);

    block.select(imgId);
    editor.setEditMode("Crop");

    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 10, y: 10, width: 400, height: 300 });
    editor.setEditMode("Transform");

    // image block keeps its original dimensions
    expect(store.getFloat(imgId, SIZE_WIDTH)).toBe(800);
    expect(store.getFloat(imgId, SIZE_HEIGHT)).toBe(600);
  });

  it("undo after exit-mode auto-commit restores page dimensions and crop props", () => {
    const pageId = createPageWithImage(1080, 1080);
    block.select(pageId);
    editor.setEditMode("Crop");

    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 100, y: 100, width: 800, height: 600 });
    editor.setEditMode("Transform");

    const store = engine._getBlockStore();
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(800);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(true);

    // Undo the crop — should restore everything atomically
    editor.undo();

    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1080);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1080);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(false);
    expect(store.getFloat(pageId, CROP_WIDTH)).toBe(0);
  });

  it("setupCropOverlay uses original image dims when available", () => {
    const pageId = createPageWithImage(1920, 1080);
    const store = engine._getBlockStore();

    // Simulate a previous crop that resized the page
    store.setProperty(pageId, PAGE_WIDTH, 960);
    store.setProperty(pageId, PAGE_HEIGHT, 540);
    store.setProperty(pageId, CROP_ENABLED, true);
    store.setProperty(pageId, CROP_X, 100);
    store.setProperty(pageId, CROP_Y, 50);
    store.setProperty(pageId, CROP_WIDTH, 960);
    store.setProperty(pageId, CROP_HEIGHT, 540);

    block.select(pageId);
    editor.setEditMode("Crop");

    // Should show overlay with ORIGINAL dims (1920×1080), not current page dims (960×540)
    expect(renderer.showCropOverlay).toHaveBeenCalledWith(
      pageId,
      { x: 0, y: 0, width: 1920, height: 1080 },
      { x: 100, y: 50, width: 960, height: 540 },
      { rotation: 0, flipH: false, flipV: false, sourceWidth: 1920, sourceHeight: 1080 },
    );
  });

  it("setupCropOverlay falls back to page dims when originals are 0", () => {
    const store = engine._getBlockStore();
    const cmd = new CreateBlockCommand(store, "page");
    engine.exec(cmd);
    const pageId = cmd.getCreatedId()!;
    store.setProperty(pageId, PAGE_WIDTH, 500);
    store.setProperty(pageId, PAGE_HEIGHT, 500);
    // IMAGE_ORIGINAL_WIDTH/HEIGHT default to 0

    block.select(pageId);
    editor.setEditMode("Crop");

    expect(renderer.showCropOverlay).toHaveBeenCalledWith(
      pageId,
      { x: 0, y: 0, width: 500, height: 500 },
      undefined,
      { rotation: 0, flipH: false, flipV: false, sourceWidth: 500, sourceHeight: 500 },
    );
  });

  it("setupCropOverlay swaps imageRect dims after 90° rotation", () => {
    const store = engine._getBlockStore();
    // Create a portrait page with original dims 640×960
    const pageId = createPageWithImage(640, 960);

    // Rotate 90° CW — swaps PAGE_WIDTH/HEIGHT to 960×640
    block.rotateClockwise(pageId);

    expect(store.getFloat(pageId, IMAGE_ROTATION)).toBe(90);
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(960);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(640);

    // Enter crop mode
    block.select(pageId);
    vi.mocked(renderer.showCropOverlay).mockClear();
    editor.setEditMode("Crop");

    // Should show overlay with VISUAL (rotated) dims 960×640, NOT source 640×960
    expect(renderer.showCropOverlay).toHaveBeenCalledWith(
      pageId,
      { x: 0, y: 0, width: 960, height: 640 },
      undefined,
      { rotation: 90, flipH: false, flipV: false, sourceWidth: 640, sourceHeight: 960 },
    );
  });

  it("setupCropOverlay transforms existing crop to visual space after rotation", () => {
    const store = engine._getBlockStore();
    const pageId = createPageWithImage(640, 960);

    // Simulate: previous crop in source space, then rotation
    store.setProperty(pageId, IMAGE_ROTATION, 90);
    store.setProperty(pageId, PAGE_WIDTH, 960);
    store.setProperty(pageId, PAGE_HEIGHT, 640);
    store.setProperty(pageId, CROP_ENABLED, true);
    // Source crop rect: x=0, y=0, w=640, h=480 in pre-rotation space
    store.setProperty(pageId, CROP_X, 0);
    store.setProperty(pageId, CROP_Y, 0);
    store.setProperty(pageId, CROP_WIDTH, 640);
    store.setProperty(pageId, CROP_HEIGHT, 480);

    block.select(pageId);
    vi.mocked(renderer.showCropOverlay).mockClear();
    editor.setEditMode("Crop");

    // Verify the overlay was called with visual-space imageRect (960×640)
    const call = vi.mocked(renderer.showCropOverlay).mock.calls[0];
    expect(call[1]).toEqual({ x: 0, y: 0, width: 960, height: 640 });
    // Initial crop should be transformed to visual space (non-undefined)
    expect(call[2]).toBeDefined();
    expect(call[3]).toEqual({
      rotation: 90,
      flipH: false,
      flipV: false,
      sourceWidth: 640,
      sourceHeight: 960,
    });
  });

  it("block.resetCrop restores page to original dimensions", () => {
    const pageId = createPageWithImage(1920, 1080);
    const store = engine._getBlockStore();

    // Simulate a committed crop
    store.setProperty(pageId, PAGE_WIDTH, 960);
    store.setProperty(pageId, PAGE_HEIGHT, 540);
    store.setProperty(pageId, CROP_ENABLED, true);
    store.setProperty(pageId, CROP_X, 100);
    store.setProperty(pageId, CROP_Y, 50);
    store.setProperty(pageId, CROP_WIDTH, 960);
    store.setProperty(pageId, CROP_HEIGHT, 540);

    block.resetCrop(pageId);

    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1920);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1080);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(false);
    expect(store.getFloat(pageId, CROP_X)).toBe(0);
    expect(store.getFloat(pageId, CROP_Y)).toBe(0);
    expect(store.getFloat(pageId, CROP_WIDTH)).toBe(0);
    expect(store.getFloat(pageId, CROP_HEIGHT)).toBe(0);
  });

  it("block.resetCrop is a single undo operation", () => {
    const pageId = createPageWithImage(1920, 1080);
    const store = engine._getBlockStore();

    // Simulate a committed crop
    store.setProperty(pageId, PAGE_WIDTH, 960);
    store.setProperty(pageId, PAGE_HEIGHT, 540);
    store.setProperty(pageId, CROP_ENABLED, true);
    store.setProperty(pageId, CROP_WIDTH, 960);
    store.setProperty(pageId, CROP_HEIGHT, 540);

    // Clear history so resetCrop is the only entry
    engine.clearHistory();

    block.resetCrop(pageId);

    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1920);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(false);

    // Undo should restore the crop
    editor.undo();
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(960);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(true);
  });

  it("exit-mode auto-commit + undo + redo round-trips correctly", () => {
    const pageId = createPageWithImage(1080, 1080);
    block.select(pageId);
    editor.setEditMode("Crop");

    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 0, y: 0, width: 1080, height: 607 });
    editor.setEditMode("Transform");

    const store = engine._getBlockStore();
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1080);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(607);

    editor.undo();
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1080);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1080);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(false);

    editor.redo();
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1080);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(607);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(true);
  });

  it("undo rotation while in crop mode refreshes the crop overlay", () => {
    const pageId = createPageWithImage(640, 960);
    block.select(pageId);
    editor.setEditMode("Crop");

    // Rotate 90° CW while in crop mode — swaps PAGE_WIDTH/HEIGHT
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 0, y: 0, width: 960, height: 640 });
    block.rotateClockwise(pageId);

    // Simulate what the UI does after rotation: refresh the overlay
    editor.refreshCropOverlay();
    vi.mocked(renderer.showCropOverlay).mockClear();

    // Undo the rotation — should auto-refresh the crop overlay
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 0, y: 0, width: 960, height: 640 });
    editor.undo();

    // The crop overlay should have been re-shown with restored (pre-rotation) dimensions
    expect(renderer.showCropOverlay).toHaveBeenCalledWith(
      pageId,
      { x: 0, y: 0, width: 640, height: 960 },
      expect.objectContaining({ width: 640, height: 960 }),
      { rotation: 0, flipH: false, flipV: false, sourceWidth: 640, sourceHeight: 960 },
    );
  });
});

describe("EditorAPI — crop keeps child blocks anchored to image content", () => {
  let engine: EditxEngine;
  let editor: EditorAPI;
  let block: BlockAPI;
  let renderer: RendererAdapter;

  function createPageWithImage(w: number, h: number) {
    const store = engine._getBlockStore();
    const cmd = new CreateBlockCommand(store, "page");
    engine.exec(cmd);
    const id = cmd.getCreatedId()!;
    store.setProperty(id, PAGE_WIDTH, w);
    store.setProperty(id, PAGE_HEIGHT, h);
    store.setProperty(id, IMAGE_SRC, "test.png");
    store.setProperty(id, IMAGE_ORIGINAL_WIDTH, w);
    store.setProperty(id, IMAGE_ORIGINAL_HEIGHT, h);
    return id;
  }

  beforeEach(() => {
    renderer = createMockRenderer();
    engine = new EditxEngine({ renderer });
    block = new BlockAPI(engine);
    editor = new EditorAPI(engine);
    editor._setBlockAPI(block);
    block._setApplyCropRatioHandler((ratio) => editor._getCrop().applyCropRatio(ratio));
  });

  it("translates child positions by the crop offset on commit", () => {
    const pageId = createPageWithImage(2000, 1333);
    const textId = block.addText(pageId, 753, 583, 494, 141, "Title");
    const store = engine._getBlockStore();

    block.select(pageId);
    editor.setEditMode("Crop");

    // Crop that removes 100px from the left and 50px from the top.
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 100, y: 50, width: 1600, height: 900 });
    editor.setEditMode("Transform");

    // Child stays glued to the same image content: shifted by −(cropTopLeft).
    expect(store.getFloat(textId, POSITION_X)).toBeCloseTo(653, 3);
    expect(store.getFloat(textId, POSITION_Y)).toBeCloseTo(533, 3);
  });

  it("re-anchors children relative to a previous crop origin on re-commit", () => {
    const pageId = createPageWithImage(2000, 1333);
    const store = engine._getBlockStore();
    // Simulate a committed 16:9 crop: page origin is at visual (0, 104).
    store.setProperty(pageId, PAGE_WIDTH, 2000);
    store.setProperty(pageId, PAGE_HEIGHT, 1125);
    store.setProperty(pageId, CROP_ENABLED, true);
    store.setProperty(pageId, CROP_X, 0);
    store.setProperty(pageId, CROP_Y, 104);
    store.setProperty(pageId, CROP_WIDTH, 2000);
    store.setProperty(pageId, CROP_HEIGHT, 1125);
    // Child stored relative to the 16:9 page origin.
    const textId = block.addText(pageId, 753, 479, 494, 141, "Title");

    block.select(pageId);
    editor.setEditMode("Crop");

    // New crop (visual space) with origin (333, 0) — e.g. a centered square.
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 333, y: 0, width: 1333, height: 1333 });
    editor.setEditMode("Transform");

    // delta = oldTopLeft(0,104) − newTopLeft(333,0) = (−333, +104)
    expect(store.getFloat(textId, POSITION_X)).toBeCloseTo(420, 3);
    expect(store.getFloat(textId, POSITION_Y)).toBeCloseTo(583, 3);
  });

  it("does not move children when the committed crop is unchanged", () => {
    const pageId = createPageWithImage(1000, 1000);
    const textId = block.addText(pageId, 400, 400, 200, 80, "Body");
    const store = engine._getBlockStore();

    block.select(pageId);
    editor.setEditMode("Crop");

    // Exit with the full image (no crop) — nothing should shift.
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 0, y: 0, width: 1000, height: 1000 });
    editor.setEditMode("Transform");

    expect(store.getFloat(textId, POSITION_X)).toBe(400);
    expect(store.getFloat(textId, POSITION_Y)).toBe(400);
  });

  it("offsets child nodes to the full image while re-entering crop", () => {
    const pageId = createPageWithImage(2000, 1333);
    const store = engine._getBlockStore();
    // Committed crop with a non-zero origin.
    store.setProperty(pageId, PAGE_WIDTH, 1600);
    store.setProperty(pageId, PAGE_HEIGHT, 900);
    store.setProperty(pageId, CROP_ENABLED, true);
    store.setProperty(pageId, CROP_X, 100);
    store.setProperty(pageId, CROP_Y, 50);
    store.setProperty(pageId, CROP_WIDTH, 1600);
    store.setProperty(pageId, CROP_HEIGHT, 900);
    const textId = block.addText(pageId, 300, 300, 200, 80, "Title");

    block.select(pageId);
    editor.setEditMode("Crop");

    // Children get nudged by the committed crop top-left so they line up with
    // the full image the overlay renders.
    expect(renderer.offsetCropChildNodes).toHaveBeenCalledWith([textId], 100, 50);
  });

  it("child translation is part of the same undo entry as the crop", () => {
    const pageId = createPageWithImage(2000, 1333);
    const textId = block.addText(pageId, 753, 583, 494, 141, "Title");
    const store = engine._getBlockStore();

    block.select(pageId);
    editor.setEditMode("Crop");
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 100, y: 50, width: 1600, height: 900 });
    editor.setEditMode("Transform");

    expect(store.getFloat(textId, POSITION_X)).toBeCloseTo(653, 3);

    // A single undo restores both the page crop and the child position.
    editor.undo();
    expect(store.getFloat(textId, POSITION_X)).toBe(753);
    expect(store.getFloat(textId, POSITION_Y)).toBe(583);
    expect(store.getBool(pageId, CROP_ENABLED)).toBe(false);
  });
});

describe("BlockAPI — Image Rotation & Flip", () => {
  let engine: EditxEngine;
  let block: BlockAPI;
  let editor: EditorAPI;
  let renderer: RendererAdapter;
  let pageId: number;

  beforeEach(() => {
    renderer = createMockRenderer();
    engine = new EditxEngine({ renderer });
    block = new BlockAPI(engine);
    editor = new EditorAPI(engine);
    editor._setBlockAPI(block);

    // Create a page (1920 × 1080 landscape image)
    const store = engine._getBlockStore();
    const cmd = new CreateBlockCommand(store, "page");
    engine.exec(cmd);
    pageId = cmd.getCreatedId()!;
    store.setProperty(pageId, PAGE_WIDTH, 1920);
    store.setProperty(pageId, PAGE_HEIGHT, 1080);
    store.setProperty(pageId, IMAGE_SRC, "test.jpg");
    store.setProperty(pageId, IMAGE_ORIGINAL_WIDTH, 1920);
    store.setProperty(pageId, IMAGE_ORIGINAL_HEIGHT, 1080);
  });

  // --- setImageRotation / getImageRotation ---

  it("default image rotation is 0", () => {
    expect(block.getImageRotation(pageId)).toBe(0);
  });

  it("sets and gets arbitrary rotation", () => {
    block.setImageRotation(pageId, 45);
    expect(block.getImageRotation(pageId)).toBe(45);
  });

  it("clamps rotation to [-180, 180]", () => {
    block.setImageRotation(pageId, 200);
    expect(block.getImageRotation(pageId)).toBe(180);

    block.setImageRotation(pageId, -270);
    expect(block.getImageRotation(pageId)).toBe(-180);
  });

  // --- rotateClockwise ---

  it("rotateClockwise rotates by +90° and swaps page dims", () => {
    block.rotateClockwise(pageId);
    const store = engine._getBlockStore();
    expect(block.getImageRotation(pageId)).toBe(90);
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1080);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1920);
  });

  it("rotateClockwise wraps from 90→180 without dim swap", () => {
    block.rotateClockwise(pageId);
    block.rotateClockwise(pageId);
    const store = engine._getBlockStore();
    // 180° normalizes to -180 or 180
    const rot = block.getImageRotation(pageId);
    expect(Math.abs(rot)).toBe(180);
    // After two CW 90° rotations, dims should be back to original
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1920);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1080);
  });

  it("rotateClockwise is undoable as a single batch", () => {
    block.rotateClockwise(pageId);
    expect(block.getImageRotation(pageId)).toBe(90);

    editor.undo();
    expect(block.getImageRotation(pageId)).toBe(0);
    const store = engine._getBlockStore();
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1920);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1080);
  });

  // --- rotateCounterClockwise ---

  it("rotateCounterClockwise rotates by -90° and swaps page dims", () => {
    block.rotateCounterClockwise(pageId);
    const store = engine._getBlockStore();
    expect(block.getImageRotation(pageId)).toBe(-90);
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1080);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1920);
  });

  // --- flipCropHorizontal / flipCropVertical ---

  it("flipCropHorizontal toggles the flip flag", () => {
    const store = engine._getBlockStore();
    expect(store.getBool(pageId, CROP_FLIP_HORIZONTAL)).toBe(false);

    block.flipCropHorizontal(pageId);
    expect(store.getBool(pageId, CROP_FLIP_HORIZONTAL)).toBe(true);

    block.flipCropHorizontal(pageId);
    expect(store.getBool(pageId, CROP_FLIP_HORIZONTAL)).toBe(false);
  });

  it("flipCropVertical toggles the flip flag", () => {
    const store = engine._getBlockStore();
    expect(store.getBool(pageId, CROP_FLIP_VERTICAL)).toBe(false);

    block.flipCropVertical(pageId);
    expect(store.getBool(pageId, CROP_FLIP_VERTICAL)).toBe(true);

    block.flipCropVertical(pageId);
    expect(store.getBool(pageId, CROP_FLIP_VERTICAL)).toBe(false);
  });

  // --- resetRotationAndFlip ---

  it("resetRotationAndFlip restores everything to defaults", () => {
    block.rotateClockwise(pageId);
    block.flipCropHorizontal(pageId);
    block.flipCropVertical(pageId);

    block.resetRotationAndFlip(pageId);
    const store = engine._getBlockStore();
    expect(block.getImageRotation(pageId)).toBe(0);
    expect(store.getBool(pageId, CROP_FLIP_HORIZONTAL)).toBe(false);
    expect(store.getBool(pageId, CROP_FLIP_VERTICAL)).toBe(false);
    // Dims restored from original image size
    expect(store.getFloat(pageId, PAGE_WIDTH)).toBe(1920);
    expect(store.getFloat(pageId, PAGE_HEIGHT)).toBe(1080);
  });

  it("resetRotationAndFlip is undoable as a single batch", () => {
    block.rotateClockwise(pageId);
    block.flipCropHorizontal(pageId);

    block.resetRotationAndFlip(pageId);
    expect(block.getImageRotation(pageId)).toBe(0);

    editor.undo();
    expect(block.getImageRotation(pageId)).toBe(90);
    expect(engine._getBlockStore().getBool(pageId, CROP_FLIP_HORIZONTAL)).toBe(true);
  });
});

// ── applyCropDimensions / getCropVisualDimensions ────────────────

describe("EditorCrop — applyCropDimensions & getCropVisualDimensions", () => {
  let engine: EditxEngine;
  let editor: EditorAPI;
  let block: BlockAPI;
  let renderer: RendererAdapter;

  function createPageWithImage(w: number, h: number) {
    const store = engine._getBlockStore();
    const cmd = new CreateBlockCommand(store, "page");
    engine.exec(cmd);
    const id = cmd.getCreatedId()!;
    store.setProperty(id, PAGE_WIDTH, w);
    store.setProperty(id, PAGE_HEIGHT, h);
    store.setProperty(id, IMAGE_SRC, "test.png");
    store.setProperty(id, IMAGE_ORIGINAL_WIDTH, w);
    store.setProperty(id, IMAGE_ORIGINAL_HEIGHT, h);
    return id;
  }

  beforeEach(() => {
    renderer = createMockRenderer();
    engine = new EditxEngine({ renderer });
    block = new BlockAPI(engine);
    editor = new EditorAPI(engine);
    editor._setBlockAPI(block);
    block._setApplyCropRatioHandler((ratio) => editor._getCrop().applyCropRatio(ratio));
    block._setApplyCropDimensionsHandler((w, h) => editor._getCrop().applyCropDimensions(w, h));
    block._setGetCropVisualDimensionsHandler(() => editor._getCrop().getCropVisualDimensions());
  });

  it("applyCropDimensions sets crop overlay to exact pixel size", () => {
    const pageId = createPageWithImage(1920, 1080);
    block.select(pageId);
    editor.setEditMode("Crop");

    // Mock: image rect = full image, current crop = full image
    vi.mocked(renderer.getCropImageRect).mockReturnValue({ x: 0, y: 0, width: 1920, height: 1080 });
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 0, y: 0, width: 1920, height: 1080 });

    block.applyCropDimensions(pageId, 1080, 1080);

    // Should lock the ratio to 1:1
    expect(renderer.setCropRatio).toHaveBeenCalledWith(1);
    // Should set the crop rect to 1080×1080 centered on the old center
    expect(renderer.setCropRect).toHaveBeenCalledWith(
      expect.objectContaining({ width: 1080, height: 1080 }),
    );
    expect(renderer.fitToRect).toHaveBeenCalled();
  });

  it("applyCropDimensions clamps to image bounds when requested dims exceed", () => {
    const pageId = createPageWithImage(800, 600);
    block.select(pageId);
    editor.setEditMode("Crop");

    vi.mocked(renderer.getCropImageRect).mockReturnValue({ x: 0, y: 0, width: 800, height: 600 });
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 0, y: 0, width: 800, height: 600 });

    // Request 1920×1080, which exceeds 800×600. Should clamp while keeping 16:9 ratio.
    block.applyCropDimensions(pageId, 1920, 1080);

    const call = vi.mocked(renderer.setCropRect).mock.calls[0][0];
    // Width-limited: w = 800, h = 800 / (1920/1080) = 450
    expect(call.width).toBe(800);
    expect(call.height).toBe(450);
  });

  it("applyCropDimensions centers on current crop center", () => {
    const pageId = createPageWithImage(1920, 1080);
    block.select(pageId);
    editor.setEditMode("Crop");

    vi.mocked(renderer.getCropImageRect).mockReturnValue({ x: 0, y: 0, width: 1920, height: 1080 });
    // Current crop is offset — center at (500, 300)
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 200, y: 100, width: 600, height: 400 });

    block.applyCropDimensions(pageId, 400, 400);

    const call = vi.mocked(renderer.setCropRect).mock.calls[0][0];
    // Center = (500, 300), new size = 400×400 → x = 300, y = 100
    expect(call.x).toBe(300);
    expect(call.y).toBe(100);
    expect(call.width).toBe(400);
    expect(call.height).toBe(400);
  });

  it("getCropVisualDimensions returns rounded dimensions from overlay", () => {
    const pageId = createPageWithImage(1920, 1080);
    block.select(pageId);
    editor.setEditMode("Crop");

    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 10, y: 20, width: 960.7, height: 540.3 });

    const dims = block.getCropVisualDimensions(pageId);
    expect(dims).toEqual({ width: 961, height: 540 });
  });

  it("getCropVisualDimensions returns null when no overlay is active", () => {
    const pageId = createPageWithImage(1920, 1080);
    vi.mocked(renderer.getCropRect).mockReturnValue(null);

    const dims = block.getCropVisualDimensions(pageId);
    expect(dims).toBeNull();
  });

  it("applyCropDimensions enforces minimum of 1px", () => {
    const pageId = createPageWithImage(1920, 1080);
    block.select(pageId);
    editor.setEditMode("Crop");

    vi.mocked(renderer.getCropImageRect).mockReturnValue({ x: 0, y: 0, width: 1920, height: 1080 });
    vi.mocked(renderer.getCropRect).mockReturnValue({ x: 0, y: 0, width: 1920, height: 1080 });

    block.applyCropDimensions(pageId, 0, -5);

    const call = vi.mocked(renderer.setCropRect).mock.calls[0][0];
    expect(call.width).toBeGreaterThanOrEqual(1);
    expect(call.height).toBeGreaterThanOrEqual(1);
  });
});
