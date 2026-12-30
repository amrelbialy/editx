import type { BlockData } from "./block/block.types";
import type { BlockExportOptions, CursorType, ExportOptions, ImageFillCrop } from "./editor-types";
import type { ImageAssetReference } from "./image-asset";
import type { PageViewBounds, RendererPageView } from "./page-view";
import type { RasterExportSnapshot } from "./raster-export-snapshot";
import type { FontFaceReference } from "./typeface";

export type { RasterExportSnapshot } from "./raster-export-snapshot";

import type { CropRect } from "./utils/crop-math";

/**
 * Payload for a block-click interaction reported by the renderer.
 * `additive` marks marquee/multi-select clicks that should only ever add to the
 * current selection (never toggle/remove), distinct from a plain shift-click.
 */
export interface BlockClickEvent {
  shiftKey: boolean;
  additive?: boolean;
  /** True when the resolved block lies within the active group context. */
  insideContext?: boolean;
}

export interface BlockTransform {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  /** Temporary renderer scale, supplied when group geometry must be baked into descendants. */
  scaleX?: number;
  scaleY?: number;
}

/** @internal Reports an exact face that is still loading or could not be loaded. */
export type RuntimeTypefaceResolver = (
  reference: FontFaceReference,
  authoredFamily: string,
  onUnavailable?: (status: "loading" | "error") => void,
) => string;

export interface RendererAdapter {
  /** Enable or disable direct canvas manipulation without disabling viewport navigation. */
  setInteractionEnabled?(enabled: boolean): void;
  /** Optional runtime-only stable asset resolution hook installed by the engine. */
  resolveImageAsset?: (reference: ImageAssetReference) => Promise<string>;
  /** Optional runtime-only notification that stable asset pixels must be resolved again. */
  invalidateImageAsset?(reference?: ImageAssetReference): void;
  /** Runtime-only exact-face alias lookup; authored family is returned while loading. */
  resolveTypeface?: RuntimeTypefaceResolver;
  /** Targeted metric/layout refresh after exact-face load or invalidation. */
  invalidateTypeface?(reference?: FontFaceReference): void;
  //
  // Initialization
  //
  init(root: HTMLElement): Promise<void>;

  //
  // Scene setup
  //
  createScene(sceneBlock: BlockData, pageBlock: BlockData): Promise<void>;
  /** Apply a transient page visibility/camera filter synchronously and idempotently. */
  setPageView?(view: RendererPageView): void;
  /** Return a currently presented page frame in layout-world coordinates. */
  getPageViewBounds?(pageId: number): PageViewBounds | null;

  //
  // Block lifecycle
  //
  syncBlock(id: number, block: BlockData): void;
  removeBlock(id: number): void;

  /** Reorder child Konva nodes to match the given child ID order (bottom→top). */
  syncChildOrder?(childIds: number[]): void;

  /**
   * Apply the active group-context stack (outermost-first). Drives the
   * draggable-scoping, dimming, and dashed-outline affordance in the renderer.
   */
  setGroupContext?(stack: number[]): void;

  //
  // Transformer
  //
  showTransformer(blockIds: number[], blockType?: string): void;
  hideTransformer(): void;
  /** Returns the screen-pixel bounding rect of the current transformer selection, or null. */
  getSelectedBlockScreenRect(): { x: number; y: number; width: number; height: number } | null;
  /** Returns the screen-pixel bounding rect of a specific block node, or null. */
  getBlockScreenRect(
    blockId: number,
  ): { x: number; y: number; width: number; height: number } | null;
  /** @internal Full local-to-screen affine transform for DOM editing overlays. */
  getBlockScreenTransform?(
    blockId: number,
  ): { a: number; b: number; c: number; d: number; e: number; f: number } | null;

  //
  // Camera / viewport
  //
  setZoom(zoom: number, animate?: boolean): void;
  getZoom(): number;

  panTo(x: number, y: number): void;
  getPan(): { x: number; y: number };

  fitToScreen(opts: { width: number; height: number; padding: number }, animate?: boolean): void;
  fitToRect(
    rect: { x: number; y: number; width: number; height: number },
    padding?: number,
    animate?: boolean,
  ): void;
  centerOnRect(
    rect: { x: number; y: number; width: number; height: number },
    animate?: boolean,
  ): void;

  //
  // Coordinate transforms
  //
  screenToWorld(pt: { x: number; y: number }): { x: number; y: number };
  worldToScreen(pt: { x: number; y: number }): { x: number; y: number };

  //
  // Render
  //
  renderFrame(): void;

  //
  // Export
  //
  /** Render the current page to an offscreen canvas and return the result as a Blob. */
  exportScene(options: ExportOptions): Promise<Blob>;
  /** @internal Render captured committed scene content; required for stable assets. */
  exportSceneSnapshot?(
    snapshot: RasterExportSnapshot,
    options: Readonly<Required<ExportOptions>>,
  ): Promise<Blob>;
  /**
   * Export a direct page of the active scene without touching live renderer state.
   * Capture committed content before awaiting assets; ignore view-only page filtering.
   * Optional for compatibility; unsupported adapters reject through the engine.
   */
  exportPage?(pageId: number, options: Readonly<Required<ExportOptions>>): Promise<Blob>;
  /** @internal Render captured committed page content; required for stable assets. */
  exportPageSnapshot?(
    pageId: number,
    snapshot: RasterExportSnapshot,
    options: Readonly<Required<ExportOptions>>,
  ): Promise<Blob>;
  /**
   * Export an authored-root preview without consulting or mutating active navigation.
   * Optional for headless and third-party renderers.
   */
  exportDocumentPreview?(
    pageId: number,
    options: Readonly<Required<ExportOptions>>,
    snapshot?: RasterExportSnapshot,
  ): Promise<Blob>;
  /** Render one block subtree into a transparent, centered PNG. */
  exportBlock(blockId: number, options: BlockExportOptions): Promise<Blob>;
  /** @internal Render a captured committed block subtree; required for stable assets. */
  exportBlockSnapshot?(
    blockId: number,
    snapshot: RasterExportSnapshot,
    options: BlockExportOptions,
  ): Promise<Blob>;

  //
  // Cleanup
  //
  dispose(): void;

  //
  // Cursor
  //
  /** Update the rendered cursor. Optional — not all adapters manage cursors. */
  setCursor?(type: CursorType): void;

  /** Update the accent color used by the transformer and selection UI. */
  setAccentColor?(color: string): void;

  //
  // Crop overlay
  //
  showCropOverlay(
    blockId: number,
    imageRect: CropRect,
    initialCrop?: CropRect,
    transform?: {
      rotation: number;
      flipH: boolean;
      flipV: boolean;
      sourceWidth: number;
      sourceHeight: number;
    },
  ): void;
  hideCropOverlay(): void;
  /**
   * Temporarily offset child block nodes while the crop overlay is active so
   * they stay anchored to the full image being shown (the overlay expands the
   * page node to the full original image, moving the page origin). The offset
   * is visual-only and is undone when children are re-synced on teardown.
   */
  offsetCropChildNodes?(childIds: number[], dx: number, dy: number): void;
  setCropRect(rect: CropRect): void;
  setCropRatio(ratio: number | null): void;
  getCropRect(): CropRect | null;
  getCropImageRect(): CropRect | null;

  //
  // Graphic image-fill crop preview
  //
  showImageFillCropPreview?(blockId: number, crop: ImageFillCrop): ImageFillCrop | null;
  setImageFillCropPreview?(crop: ImageFillCrop, ratio?: number | null): ImageFillCrop | null;
  hideImageFillCropPreview?(): void;

  //
  // Interaction callbacks (renderer → engine)
  //
  onBlockClick?: (blockId: number, event: BlockClickEvent) => void;
  /** In continuous views, fired once at primary pointer/single-touch start before page-local gestures. */
  onPagePointerDown?: (pageId: number) => void;
  onBlockDblClick?: (blockId: number, screenPos: { x: number; y: number }) => void;
  /** Called on a double-click that should descend into a group (child under cursor, if any). */
  onEnterGroup?: (groupId: number, childId: number | null) => void;
  onBlockDragEnd?: (blockId: number, x: number, y: number) => void;
  onBlockTransformEnd?: (blockId: number, transform: BlockTransform) => void;
  onStageClick?: (worldPos: { x: number; y: number }) => void;
  /** Called when the user drags/resizes the crop overlay. */
  onCropChange?: (rect: CropRect) => void;
  /** Called for renderer-only graphic image-fill crop previews. */
  onImageFillCropPreviewChange?: (crop: ImageFillCrop) => void;
  /** Called when the dimmed area outside a graphic image-fill crop is clicked. */
  onImageFillCropDismiss?: () => void;
  /**
   * Called on every frame while a block is being dragged or resized on-canvas
   * (live, before the gesture is committed). Lets consumers track a block's
   * geometry without polling.
   */
  onBlockTransform?: (blockId: number, phase: "drag" | "resize") => void;
  /**
   * Called whenever the camera pan changes (programmatic pan, zoom
   * re-centering, fit, resize, or animation frame). Mirrors {@link onZoomChange}
   * — together they cover every viewport change that moves a block on-screen.
   */
  onPanChange?: (pan: { x: number; y: number }) => void;
}
