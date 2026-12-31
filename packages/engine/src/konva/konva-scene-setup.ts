import Konva from "konva";
import type { ImageAssetReference } from "../image-asset";
import type { BlockClickEvent, RuntimeTypefaceResolver } from "../render-adapter";
import type { CropRect } from "../utils/crop-math";
import { KonvaCamera } from "./konva-camera";
import { KonvaCropOverlay } from "./konva-crop-overlay";
import { setupInteraction } from "./konva-interaction-handler";
import { KonvaNodeFactory } from "./konva-node-factory";
import { createStyledTransformer } from "./konva-transformer-style";
import { WebGLFilterRenderer } from "./webgl-filter-renderer";

export interface SceneComponents {
  stage: Konva.Stage;
  contentLayer: Konva.Layer;
  uiLayer: Konva.Layer;
  transformer: Konva.Transformer;
  updateAccentColor: (color: string) => void;
  selectionRect: Konva.Rect;
  camera: KonvaCamera;
  nodeFactory: KonvaNodeFactory;
  cropOverlay: KonvaCropOverlay;
  webgl: WebGLFilterRenderer | null;
  disposeInteraction: () => void;
}

export interface SceneCallbacks {
  onPagePointerDown?: (pageId: number) => void;
  onBlockClick?: (blockId: number, event: BlockClickEvent) => void;
  onMarqueeSelect?: (ids: readonly number[]) => void;
  onBlockDblClick?: (blockId: number, screenPos: { x: number; y: number }) => void;
  onEnterGroup?: (groupId: number, childId: number | null) => void;
  onStageClick?: (worldPos: { x: number; y: number }) => void;
  onZoomChange?: (zoom: number) => void;
  onCropChange?: (rect: CropRect) => void;
  onBlockTransform?: (blockId: number, phase: "drag" | "resize") => void;
  getGroupContext?: () => number[];
  getOwningPageId?: (blockId: number) => number | null;
  canSelect?: (blockId: number) => boolean;
  getPageViewMode?: () => string;
  getActivePageId?: () => number | null;
  isInteractionEnabled?: () => boolean;
  resolveImageAsset?: (reference: ImageAssetReference) => Promise<string>;
  resolveTypeface?: RuntimeTypefaceResolver;
}

export function createKonvaScene(
  rootEl: HTMLElement,
  pageW: number,
  pageH: number,
  nodeMap: Map<number, Konva.Node>,
  callbacks: SceneCallbacks,
): SceneComponents {
  const stage = new Konva.Stage({
    container: rootEl as HTMLDivElement,
    width: rootEl.clientWidth,
    height: rootEl.clientHeight,
  });

  const contentLayer = new Konva.Layer();
  stage.add(contentLayer);

  const uiLayer = new Konva.Layer();
  stage.add(uiLayer);

  const { transformer, updateAccent } = createStyledTransformer(uiLayer);
  uiLayer.add(transformer);

  const selectionRect = new Konva.Rect({
    fill: "rgba(0,120,215,0.15)",
    stroke: "rgba(0,120,215,0.6)",
    strokeWidth: 1,
    visible: false,
  });
  uiLayer.add(selectionRect);

  const camera = new KonvaCamera(stage, contentLayer, uiLayer);

  let webgl: WebGLFilterRenderer | null = null;
  try {
    if (WebGLFilterRenderer.isSupported()) {
      webgl = new WebGLFilterRenderer();
    }
  } catch {
    webgl = null;
  }

  const nodeFactory = new KonvaNodeFactory(
    stage,
    webgl,
    callbacks.resolveImageAsset
      ? (reference) => callbacks.resolveImageAsset!(reference)
      : undefined,
    callbacks.resolveTypeface,
  );
  const cropOverlay = new KonvaCropOverlay(
    uiLayer,
    (rect) => callbacks.onCropChange?.(rect),
    (rect) => camera.fitToRect(rect, 24),
  );

  const disposeInteraction = setupInteraction({
    stage,
    selectionRect,
    uiLayer,
    transformer,
    nodeMap,
    camera,
    getGroupContext: callbacks.getGroupContext ?? (() => []),
    isInteractionEnabled: callbacks.isInteractionEnabled,
    callbacks: {
      onPagePointerDown: (pageId) => callbacks.onPagePointerDown?.(pageId),
      onBlockClick: (blockId, event) => callbacks.onBlockClick?.(blockId, event),
      onMarqueeSelect: callbacks.onMarqueeSelect,
      onBlockDblClick: (blockId, screenPos) => callbacks.onBlockDblClick?.(blockId, screenPos),
      onEnterGroup: (groupId, childId) => callbacks.onEnterGroup?.(groupId, childId),
      onStageClick: (worldPos) => callbacks.onStageClick?.(worldPos),
      onBlockTransform: (blockId, phase) => callbacks.onBlockTransform?.(blockId, phase),
      getOwningPageId: callbacks.getOwningPageId,
      canSelect: callbacks.canSelect,
    },
    getPageViewMode: callbacks.getPageViewMode,
    getActivePageId: callbacks.getActivePageId,
  });

  // The transformer (block + crop) counter-scales itself for zoom via Konva, so
  // its handles are already screen-constant. Only the plain overlay shapes that
  // live directly on the zoom-scaled uiLayer need manual 1/zoom stroke sizing.
  camera.setZoomChangeListener((zoom) => {
    selectionRect.strokeWidth(1 / zoom);
    cropOverlay.applyViewportScale(zoom);
    cropOverlay.refreshBlock();
    callbacks.onZoomChange?.(zoom);
  });

  camera.setPageSize(pageW, pageH);

  return {
    stage,
    contentLayer,
    uiLayer,
    transformer,
    updateAccentColor: updateAccent,
    selectionRect,
    camera,
    nodeFactory,
    cropOverlay,
    webgl,
    disposeInteraction,
  };
}
