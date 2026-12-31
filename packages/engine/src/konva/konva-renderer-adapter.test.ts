import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BlockData } from "../block/block.types";
import type { CropRect } from "../utils/crop-math";

const scene = vi.hoisted(() => {
  const layer = () => ({ add: vi.fn(), batchDraw: vi.fn(), on: vi.fn() });
  const contentLayer = layer();
  const uiLayer = layer();
  const stage = {
    width: vi.fn(() => 0),
    height: vi.fn(() => 0),
    batchDraw: vi.fn(),
    draw: vi.fn(),
    destroy: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    getPointerPosition: vi.fn(() => null),
    container: vi.fn(() => ({ style: { cursor: "" } })),
  };
  const transformer = {
    nodes: vi.fn((): unknown[] => []),
    moveToTop: vi.fn(),
    forceUpdate: vi.fn(),
    getLayer: vi.fn(() => uiLayer),
    enabledAnchors: vi.fn(),
    rotateEnabled: vi.fn(),
    keepRatio: vi.fn(),
    flipEnabled: vi.fn(),
    listening: vi.fn(),
  };
  const camera = {
    setPanChangeListener: vi.fn(),
    getZoom: vi.fn(() => 1.5),
    setPageSize: vi.fn(),
    setPageNavigationBounds: vi.fn(() => false),
    reapplyViewport: vi.fn(),
  };
  const cropOverlay = {
    applyViewportScale: vi.fn(),
    show: vi.fn(),
    showBlock: vi.fn(),
    refreshBlock: vi.fn(),
    setRatio: vi.fn(),
    hide: vi.fn(),
    destroy: vi.fn(),
    isBlockMode: vi.fn(() => false),
  };
  const nodeFactory = { createNode: vi.fn(), updateNode: vi.fn() };
  return { contentLayer, uiLayer, stage, transformer, camera, cropOverlay, nodeFactory };
});

vi.mock("./konva-scene-setup", () => ({
  createKonvaScene: vi.fn(() => ({
    stage: scene.stage,
    contentLayer: scene.contentLayer,
    uiLayer: scene.uiLayer,
    transformer: scene.transformer,
    updateAccentColor: vi.fn(),
    selectionRect: {},
    camera: scene.camera,
    nodeFactory: scene.nodeFactory,
    cropOverlay: scene.cropOverlay,
    webgl: null,
  })),
}));

import { KonvaRendererAdapter } from "./konva-renderer-adapter";

const realResizeObserver = globalThis.ResizeObserver;
class NoopResizeObserver {
  observe = vi.fn();
  disconnect = vi.fn();
  unobserve = vi.fn();
}

function pageBlock(): BlockData {
  return { properties: {} } as unknown as BlockData;
}

async function makeAdapter() {
  const adapter = new KonvaRendererAdapter();
  await adapter.init({} as unknown as HTMLElement);
  await adapter.createScene(pageBlock(), pageBlock());
  return adapter;
}

describe("KonvaRendererAdapter scoped/batched redraws", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.ResizeObserver = NoopResizeObserver as unknown as typeof ResizeObserver;
  });
  afterEach(() => {
    globalThis.ResizeObserver = realResizeObserver;
  });

  it("renderFrame batch-draws only the content + UI layers (no full stage.draw)", async () => {
    const adapter = await makeAdapter();
    scene.contentLayer.batchDraw.mockClear();
    scene.uiLayer.batchDraw.mockClear();

    adapter.renderFrame();

    expect(scene.contentLayer.batchDraw).toHaveBeenCalledTimes(1);
    expect(scene.uiLayer.batchDraw).toHaveBeenCalledTimes(1);
    expect(scene.stage.draw).not.toHaveBeenCalled();
    expect(scene.stage.batchDraw).not.toHaveBeenCalled();
  });

  it("refreshes selected transformer bounds after dirty nodes synchronize", async () => {
    const adapter = await makeAdapter();
    scene.transformer.nodes.mockReturnValueOnce([{}]);

    adapter.renderFrame();

    expect(scene.transformer.forceUpdate).toHaveBeenCalledTimes(1);
  });

  it("replaces an incompatible graphic node before applying its state", async () => {
    const Konva = (await import("konva")).default;
    const adapter = await makeAdapter();
    const rect = new Konva.Rect();
    const ellipse = new Konva.Ellipse();
    scene.nodeFactory.createNode.mockReturnValueOnce(rect).mockReturnValueOnce(ellipse);

    adapter.syncBlock(7, { type: "graphic", kind: "rect" } as BlockData);
    adapter.syncBlock(7, { type: "graphic", kind: "ellipse" } as BlockData);

    expect(scene.nodeFactory.updateNode).toHaveBeenNthCalledWith(
      1,
      rect,
      expect.anything(),
      undefined,
    );
    expect(scene.nodeFactory.updateNode).toHaveBeenNthCalledWith(
      2,
      ellipse,
      expect.anything(),
      undefined,
    );
    expect(scene.transformer.nodes).toHaveBeenCalled();
  });

  it("uses uniform corner scaling for groups and keeps rotation available", async () => {
    const adapter = await makeAdapter();
    const { default: Konva } = await import("konva");
    const group = new Konva.Group();
    scene.nodeFactory.createNode.mockReturnValueOnce(group);
    adapter.syncBlock(7, { type: "group", children: [] } as BlockData);

    adapter.showTransformer([7], "group");

    expect(scene.transformer.nodes).toHaveBeenLastCalledWith([group]);
    expect(scene.transformer.enabledAnchors).toHaveBeenLastCalledWith([
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
    ]);
    expect(scene.transformer.keepRatio).toHaveBeenLastCalledWith(true);
    expect(scene.transformer.flipEnabled).toHaveBeenLastCalledWith(false);
    expect(scene.transformer.rotateEnabled).toHaveBeenLastCalledWith(true);
    expect(scene.transformer.listening).toHaveBeenLastCalledWith(true);
  });

  it("keeps legacy page transformer controls outside continuous views", async () => {
    const adapter = await makeAdapter();
    const { default: Konva } = await import("konva");
    const page = new Konva.Group();
    scene.nodeFactory.createNode.mockReturnValueOnce(page);
    adapter.syncBlock(7, { type: "page", properties: {} } as BlockData);

    adapter.showTransformer([7], "page");

    expect(scene.transformer.nodes).toHaveBeenLastCalledWith([page]);
    expect(scene.transformer.enabledAnchors).toHaveBeenLastCalledWith([
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
      "middle-left",
      "middle-right",
      "top-center",
      "bottom-center",
    ]);
    expect(scene.transformer.keepRatio).toHaveBeenLastCalledWith(true);
    expect(scene.transformer.flipEnabled).toHaveBeenLastCalledWith(true);
    expect(scene.transformer.rotateEnabled).toHaveBeenLastCalledWith(true);
    expect(scene.transformer.listening).toHaveBeenLastCalledWith(true);
  });

  it("shows continuous page selection as a non-listening outline without handles", async () => {
    const adapter = await makeAdapter();
    adapter.setPageView({
      mode: "vertical-pages",
      activePageId: 7,
      pages: [{ id: 7, width: 1080, height: 1080 }],
    });

    adapter.showTransformer([], "page");

    expect(scene.transformer.enabledAnchors).toHaveBeenLastCalledWith([]);
    expect(scene.transformer.rotateEnabled).toHaveBeenLastCalledWith(false);
    expect(scene.transformer.flipEnabled).toHaveBeenLastCalledWith(false);
    expect(scene.transformer.listening).toHaveBeenLastCalledWith(false);

    adapter.showTransformer([], "graphic");
    expect(scene.transformer.rotateEnabled).toHaveBeenLastCalledWith(true);
    expect(scene.transformer.listening).toHaveBeenLastCalledWith(true);
  });

  it("showCropOverlay uses a scoped content-layer batchDraw, not stage.batchDraw", async () => {
    const adapter = await makeAdapter();
    scene.contentLayer.batchDraw.mockClear();

    const imageRect: CropRect = { x: 0, y: 0, width: 100, height: 80 };
    adapter.showCropOverlay(7, imageRect);

    // Overlay is set up + scaled to the current zoom, and the content layer is
    // the only thing redrawn — the whole stage is never batch-drawn.
    expect(scene.cropOverlay.applyViewportScale).toHaveBeenCalledWith(1.5);
    expect(scene.cropOverlay.show).toHaveBeenCalledWith(imageRect, undefined);
    expect(scene.contentLayer.batchDraw).toHaveBeenCalledTimes(1);
    expect(scene.stage.batchDraw).not.toHaveBeenCalled();
    expect(scene.stage.draw).not.toHaveBeenCalled();
  });

  it("points the camera pan-clamp bounds at the full image rect while cropping", async () => {
    const adapter = await makeAdapter();
    scene.camera.setPageSize.mockClear();

    // Crop mode renders the full original image, so pan clamping must use those
    // bounds — otherwise fitToRect(crop) gets clamped back to the (smaller)
    // committed page size and the crop can't be centered in the viewport.
    const imageRect: CropRect = { x: 0, y: 0, width: 2000, height: 1333 };
    adapter.showCropOverlay(7, imageRect);

    expect(scene.camera.setPageSize).toHaveBeenCalledWith(2000, 1333);
  });

  it("restores the committed page size for pan clamping when cropping ends", async () => {
    const adapter = await makeAdapter();
    // createScene seeds #lastPageSize from the page block (defaults to 1080×1080).
    adapter.showCropOverlay(7, { x: 0, y: 0, width: 2000, height: 1333 });
    scene.camera.setPageSize.mockClear();

    adapter.hideCropOverlay();

    expect(scene.camera.setPageSize).toHaveBeenCalledWith(1080, 1080);
    expect(scene.cropOverlay.hide).toHaveBeenCalledTimes(1);
  });
});
