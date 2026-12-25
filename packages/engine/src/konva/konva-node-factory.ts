import Konva from "konva";
import type { BlockData } from "../block/block.types";
import {
  OPACITY,
  POSITION_X,
  POSITION_Y,
  ROTATION,
  SIZE_HEIGHT,
  SIZE_WIDTH,
  VISIBLE,
} from "../block/property-keys";
import type { BlockTransform } from "../render-adapter";
import type { FontFaceReference } from "../typeface";
import { FormattedText } from "./formatted-text";
import { createGroupNode, updateGroupNode } from "./konva-group-node";
import type { RuntimeImageAssetResolver } from "./konva-image-source";
import { updateImageNode } from "./konva-image-updater";
import { attachNodeHandlers, isCenterOriginNode } from "./konva-node-handlers";
import { createPageNode, updatePageNode } from "./konva-page-node";
import { createPathNode, updatePathNode } from "./konva-path-node";
import {
  updateArrowNode,
  updateEllipseNode,
  updatePolygonNode,
  updateRectNode,
  updateStarNode,
} from "./konva-shape-updaters";
import { updateTextNode } from "./konva-text-updater";
import type { WebGLFilterRenderer } from "./webgl-filter-renderer";

export interface NodeCallbacks {
  onDragEnd: (id: number, x: number, y: number) => void;
  onTransformEnd: (id: number, transform: BlockTransform) => void;
  getActiveAnchor?: () => string;
}

/**
 * Creates and updates Konva nodes for block data.
 */
export class KonvaNodeFactory {
  #stage: Konva.Stage;
  #webgl: WebGLFilterRenderer | null;
  #resolveAsset?: RuntimeImageAssetResolver;
  #resolveTypeface?: (reference: FontFaceReference, authoredFamily: string) => string;

  constructor(
    stage: Konva.Stage,
    webgl?: WebGLFilterRenderer | null,
    resolveAsset?: RuntimeImageAssetResolver,
    resolveTypeface?: (reference: FontFaceReference, authoredFamily: string) => string,
  ) {
    this.#stage = stage;
    this.#webgl = webgl ?? null;
    this.#resolveAsset = resolveAsset;
    this.#resolveTypeface = resolveTypeface;
  }

  createNode(
    id: number,
    block: BlockData,
    callbacks: NodeCallbacks,
    resolveBlock?: (id: number) => BlockData | undefined,
  ): Konva.Shape | Konva.Group | null {
    if (block.type === "page") {
      return createPageNode(id);
    }
    if (block.type === "group") {
      return createGroupNode(id, callbacks);
    }

    let shapeKind: string = block.kind || "rect";
    if (block.type === "graphic" && block.shapeId != null && resolveBlock) {
      const shapeBlock = resolveBlock(block.shapeId);
      if (shapeBlock) shapeKind = shapeBlock.kind || "rect";
    }

    let node: Konva.Shape;

    if (block.type === "image") {
      node = new Konva.Image({
        name: `block-${id}`,
        draggable: true,
        image: undefined as unknown as CanvasImageSource,
      });
    } else if (block.type === "text") {
      node = new FormattedText({
        name: `block-${id}`,
        draggable: true,
      });
    } else if (shapeKind === "ellipse") {
      node = new Konva.Ellipse({
        name: `block-${id}`,
        draggable: true,
        radiusX: 50,
        radiusY: 50,
      });
    } else if (shapeKind === "polygon") {
      node = new Konva.RegularPolygon({
        name: `block-${id}`,
        draggable: true,
        sides: 5,
        radius: 50,
      });
    } else if (shapeKind === "star") {
      node = new Konva.Star({
        name: `block-${id}`,
        draggable: true,
        numPoints: 5,
        innerRadius: 25,
        outerRadius: 50,
      });
    } else if (shapeKind === "line") {
      node = new Konva.Arrow({
        name: `block-${id}`,
        draggable: true,
        points: [0, 0, 100, 0],
        pointerLength: 10,
        pointerWidth: 10,
      });
    } else if (shapeKind === "path") {
      node = createPathNode(id);
    } else {
      node = new Konva.Rect({
        name: `block-${id}`,
        draggable: true,
      });
    }
    node.setAttr("blockId", id);
    attachNodeHandlers(node, id, block, callbacks);
    return node;
  }

  updateNode(
    node: Konva.Node,
    block: BlockData,
    resolveBlock?: (id: number) => BlockData | undefined,
  ): { autoHeight?: number; autoWidth?: number } | undefined {
    const props = block.properties;
    node.setAttr("__resolveImageAsset", this.#resolveAsset);
    if (block.type === "page") {
      updatePageNode(
        node as Konva.Group,
        block,
        this.#stage,
        this.#webgl,
        resolveBlock,
        this.#resolveAsset,
      );
      return;
    }
    if (block.type === "group") {
      updateGroupNode(node as Konva.Group, block);
      return;
    }
    const x = (props[POSITION_X] as number) ?? 0;
    const y = (props[POSITION_Y] as number) ?? 0;
    const width = (props[SIZE_WIDTH] as number) ?? 100;
    const height = (props[SIZE_HEIGHT] as number) ?? 100;
    const rotation = (props[ROTATION] as number) ?? 0;
    const opacity = (props[OPACITY] as number) ?? 1;
    const visible = (props[VISIBLE] as boolean) ?? true;
    // Center-origin shapes store top-left in engine; convert to center for Konva
    const isCenterOrigin = isCenterOriginNode(node);
    const nx = isCenterOrigin ? x + width / 2 : x;
    const ny = isCenterOrigin ? y + height / 2 : y;
    node.setAttrs({ x: nx, y: ny, rotation, opacity, visible });
    if (block.type === "image") {
      updateImageNode(
        node as Konva.Image,
        props,
        width,
        height,
        this.#stage,
        this.#webgl,
        block,
        resolveBlock,
        this.#resolveAsset,
      );
      return;
    }

    if (block.type === "text") {
      const result = updateTextNode(
        node as FormattedText,
        props,
        width,
        height,
        block,
        resolveBlock,
        this.#resolveTypeface,
      );
      const out: { autoHeight?: number; autoWidth?: number } = {};
      if (result.computedHeight != null) out.autoHeight = result.computedHeight;
      if (result.computedWidth != null) out.autoWidth = result.computedWidth;
      return out;
    }

    if (node instanceof Konva.Ellipse) {
      updateEllipseNode(node, props, width, height, block, resolveBlock, this.#webgl);
      return;
    }
    if (node instanceof Konva.RegularPolygon) {
      updatePolygonNode(node, props, width, height, block, resolveBlock, this.#webgl);
      return;
    }
    if (node instanceof Konva.Star) {
      updateStarNode(node, props, width, height, block, resolveBlock, this.#webgl);
      return;
    }
    if (node instanceof Konva.Arrow) {
      updateArrowNode(node, props, width, height, block, resolveBlock, this.#webgl);
      return;
    }
    if (node instanceof Konva.Path) {
      updatePathNode(node, props, width, height, block, resolveBlock, this.#webgl);
      return;
    }
    if (node instanceof Konva.Rect) {
      updateRectNode(node, props, width, height, block, resolveBlock, this.#webgl);
    }
  }
}
