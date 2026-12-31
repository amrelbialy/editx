import type Konva from "konva";
import type { BlockData } from "../block/block.types";
import type { BlockCapabilities } from "../block/block-capabilities";
import type { ImageFillCrop } from "../editor-types";
import type { ImageAssetReference } from "../image-asset";
import type { RendererPageView } from "../page-view";
import type { BlockClickEvent, BlockTransform, RuntimeTypefaceResolver } from "../render-adapter";
import type { CropRect } from "../utils/crop-math";
import type { KonvaCamera } from "./konva-camera";
import type { KonvaCropOverlay } from "./konva-crop-overlay";
import { KonvaGroupInteraction } from "./konva-group-interaction";
import type { KonvaHoverOutline } from "./konva-hover-outline";
import type { KonvaImageFillCrop } from "./konva-image-fill-crop";
import type { KonvaNodeFactory } from "./konva-node-factory";
import type { SourceCropPreview } from "./konva-source-crop-preview";
import type { WebGLFilterRenderer } from "./webgl-filter-renderer";

export interface KonvaRendererCallbacks {
  onPagePointerDown?: (pageId: number) => void;
  onBlockClick?: (blockId: number, event: BlockClickEvent) => void;
  onMarqueeSelect?: (ids: readonly number[]) => void;
  onBlockDblClick?: (blockId: number, screenPos: { x: number; y: number }) => void;
  onEnterGroup?: (groupId: number, childId: number | null) => void;
  onBlockDragEnd?: (blockId: number, x: number, y: number) => void;
  onBlockTransformEnd?: (blockId: number, transform: BlockTransform, anchorName?: string) => void;
  onStageClick?: (worldPos: { x: number; y: number }) => void;
  onCropChange?: (rect: CropRect) => void;
  onImageFillCropPreviewChange?: (crop: ImageFillCrop) => void;
  onImageFillCropDismiss?: () => void;
  onZoomChange?: (zoom: number) => void;
  onPanChange?: (pan: { x: number; y: number }) => void;
  onBlockTransform?: (blockId: number, phase: "drag" | "resize") => void;
  getSelectedBlockIds?: () => number[];
  onAutoSize?: (blockId: number, computedHeight: number) => void;
  onAutoWidth?: (blockId: number, computedWidth: number) => void;
  resolveBlock?: (id: number) => BlockData | undefined;
  resolveCapabilities?: (id: number) => BlockCapabilities | undefined;
  resolveImageAsset?: (reference: ImageAssetReference) => Promise<string>;
  resolveTypeface?: RuntimeTypefaceResolver;
}

export class KonvaRendererContext {
  stage!: Konva.Stage;
  rootEl!: HTMLElement;
  contentLayer!: Konva.Layer;
  uiLayer!: Konva.Layer;
  transformer!: Konva.Transformer & { _bindHoverEvents?: () => void };
  selectionRect!: Konva.Rect;
  camera!: KonvaCamera;
  nodeFactory!: KonvaNodeFactory;
  cropOverlay!: KonvaCropOverlay;
  hoverOutline!: KonvaHoverOutline;
  imageFillCrop!: KonvaImageFillCrop;
  groupOutline!: Konva.Rect;

  readonly nodeMap = new Map<number, Konva.Node>();
  readonly groupInteraction = new KonvaGroupInteraction();
  resizeObserver?: ResizeObserver;
  lastPageSize?: { width: number; height: number };
  legacyPageSize?: { width: number; height: number };
  readonly pageSizes = new Map<number, { width: number; height: number }>();
  pageView: RendererPageView = { mode: "all-pages" };
  webgl: WebGLFilterRenderer | null = null;
  updateAccentColor?: (color: string) => void;
  groupContext: number[] = [];
  cropPageOffset = { x: 0, y: 0 };
  sourceImageCropPreview?: SourceCropPreview;
  canvasInteractionEnabled = true;

  constructor(readonly callbacks: KonvaRendererCallbacks) {}

  getCropFitRect(): CropRect | null {
    if (!this.cropOverlay?.isVisible() || this.cropOverlay.isBlockMode()) return null;
    if (this.sourceImageCropPreview) return null;
    return this.cropOverlay.getCropRect() ?? this.cropOverlay.getImageRect();
  }
}
