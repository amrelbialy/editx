import type Konva from "konva";
import type { BlockData } from "../block/block.types";
import {
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
} from "../block/property-keys";
import type { ImageAssetReference } from "../image-asset";
import type { RendererPageView } from "../page-view";
import type { BlockTransform } from "../render-adapter";
import type { FontFaceReference } from "../typeface";
import { getNodeScreenTransform } from "./konva-block-screen-transform";
import { applyGroupContext } from "./konva-group-affordance";
import { containerForBlock, nestGroupChildren } from "./konva-group-node";
import { replaceIncompatibleNode } from "./konva-node-replacement";
import { KonvaPageView } from "./konva-page-view";
import type { KonvaRendererContext } from "./konva-renderer-context";
import { canResizeSelection } from "./konva-transform-eligibility";

export class KonvaRendererBlocks {
  readonly pageView: KonvaPageView;
  #selectedBlockIds: number[] = [];
  #selectedBlockType?: string;

  constructor(private readonly context: KonvaRendererContext) {
    this.pageView = new KonvaPageView(context);
  }

  #matchesReference(
    block: BlockData,
    sourceKey: string,
    assetKey: string,
    reference?: ImageAssetReference,
  ): boolean {
    const sourceId = block.properties[sourceKey];
    const assetId = block.properties[assetKey];
    if (typeof sourceId !== "string" || !sourceId || typeof assetId !== "string" || !assetId) {
      return false;
    }
    return !reference || (reference.sourceId === sourceId && reference.assetId === assetId);
  }

  syncBlock(id: number, block: BlockData): void {
    if (
      block.type === "scene" ||
      block.type === "effect" ||
      block.type === "shape" ||
      block.type === "fill"
    )
      return;

    const context = this.context;
    if (!context.nodeFactory) return;
    let node = context.nodeMap.get(id);
    const callbacks = {
      onDragEnd: (blockId: number, x: number, y: number) =>
        context.canvasInteractionEnabled && context.callbacks.onBlockDragEnd?.(blockId, x, y),
      onTransformEnd: (blockId: number, transform: BlockTransform) => {
        if (!context.canvasInteractionEnabled) return;
        if (context.imageFillCrop?.captureTransform(blockId, transform)) return;
        const anchor = context.transformer?.getActiveAnchor?.() ?? "";
        context.callbacks.onBlockTransformEnd?.(blockId, transform, anchor);
      },
      getActiveAnchor: () => context.transformer?.getActiveAnchor?.() ?? "",
    };

    if (!node) {
      const created = context.nodeFactory.createNode(
        id,
        block,
        callbacks,
        context.callbacks.resolveBlock,
      );
      if (!created) return;
      node = created;
      context.nodeMap.set(id, node);
      context.contentLayer.add(node as Konva.Group | Konva.Shape);
      context.hoverOutline.bind(node, () => this.pageView.isContinuous());
    } else {
      node = replaceIncompatibleNode({
        id,
        block,
        node,
        nodeMap: context.nodeMap,
        factory: context.nodeFactory,
        callbacks,
        transformer: context.transformer,
        contentLayer: context.contentLayer,
        bindHover: (replacement) =>
          context.hoverOutline.bind(replacement, () => this.pageView.isContinuous()),
        clearHover: (retired) => context.hoverOutline.clearNode(retired),
        resolveBlock: context.callbacks.resolveBlock,
      });
    }

    const result = context.nodeFactory.updateNode(node, block, context.callbacks.resolveBlock);
    context.imageFillCrop?.reapply(id);

    // Keep the Konva tree mirroring the block tree: nest grouped children inside
    // their group node so their stored coords stay parent-relative (no abs↔local
    // math), and re-home a block whenever its group membership changes.
    if (block.type === "group") {
      nestGroupChildren(node as Konva.Group, block.children, context.nodeMap);
    } else if (block.type !== "page") {
      const container = containerForBlock(block, context.nodeMap, context.contentLayer);
      if (node.getParent() !== container) node.moveTo(container);
    }

    context.transformer.moveToTop();
    if (result && result.autoHeight != null) {
      context.callbacks.onAutoSize?.(id, result.autoHeight);
    }
    if (result && result.autoWidth != null) {
      context.callbacks.onAutoWidth?.(id, result.autoWidth);
    }
    if (block.type === "page") {
      this.pageView.recordPage(block);
    }
    this.pageView.recordNodeSync(id, node);
    this.applyGroupContext();
    if (this.#selectedBlockIds.length > 0) this.#renderTransformerSelection();
  }

  setGroupContext(stack: number[]): void {
    const context = this.context;
    context.groupContext = [...stack];
    this.applyGroupContext();
    context.uiLayer.batchDraw();
    context.contentLayer.batchDraw();
  }

  applyGroupContext(): void {
    const context = this.context;
    if (!context.groupOutline) return;
    applyGroupContext({
      stack: context.groupContext,
      nodeMap: context.nodeMap,
      contentLayer: context.contentLayer,
      outline: context.groupOutline,
      interactionEnabled: context.canvasInteractionEnabled,
      canMove: (id) => context.callbacks?.resolveCapabilities?.(id)?.movable !== false,
      getSelectedBlockIds: context.callbacks.getSelectedBlockIds,
    });
  }

  syncChildOrder(childIds: number[]): void {
    const context = this.context;
    for (const childId of childIds) {
      context.nodeMap.get(childId)?.moveToTop();
    }
    context.transformer?.moveToTop();
  }

  setPageView(view: RendererPageView): void {
    this.pageView.set(view);
    if (this.#selectedBlockIds.length > 0) this.#renderTransformerSelection();
  }

  removeBlock(id: number): void {
    const context = this.context;
    const node = context.nodeMap.get(id);
    this.pageView.remove(id);
    this.#selectedBlockIds = this.#selectedBlockIds.filter((blockId) => blockId !== id);
    if (this.#selectedBlockIds.length === 0) this.#selectedBlockType = undefined;
    if (!node) return;
    const trNodes = context.transformer.nodes();
    if (trNodes.includes(node)) {
      context.transformer.nodes(trNodes.filter((candidate) => candidate !== node));
    }
    context.hoverOutline.clearNode(node);
    node.destroy();
    context.nodeMap.delete(id);
  }

  invalidateImageAsset(reference?: ImageAssetReference): void {
    const context = this.context;
    const blocks = [...context.nodeMap.keys()]
      .map((id) => context.callbacks.resolveBlock?.(id))
      .filter((block): block is BlockData => block !== undefined)
      .filter((block) => this.#usesImageAsset(block, reference));
    for (const block of blocks) {
      const node = context.nodeMap.get(block.id);
      const imageNode: Konva.Node | undefined =
        block.type === "page" ? (node as Konva.Group | undefined)?.children[1] : node;
      imageNode?.setAttr("__authoredImageIdentity", undefined);
      imageNode?.setAttr("loadedSrc", undefined);
      node?.setAttr("__fillLoadedIdentity", undefined);
      node?.setAttr("__fillImageRequest", undefined);
      this.syncBlock(block.id, block);
    }
    context.contentLayer?.batchDraw();
  }

  invalidateTypeface(reference?: FontFaceReference): void {
    const context = this.context;
    for (const id of context.nodeMap.keys()) {
      const block = context.callbacks.resolveBlock?.(id);
      if (block?.type !== "text" || !this.#usesTypeface(block, reference)) continue;
      this.syncBlock(id, block);
    }
    context.contentLayer?.batchDraw();
  }

  #usesTypeface(block: BlockData, reference?: FontFaceReference): boolean {
    const runs = block.properties["text/runs"];
    if (!Array.isArray(runs)) return false;
    return runs.some((run) => {
      const face = (run as { style?: { fontFace?: FontFaceReference } }).style?.fontFace;
      return (
        !!face &&
        (!reference ||
          (face.sourceId === reference.sourceId &&
            face.typefaceId === reference.typefaceId &&
            face.faceId === reference.faceId))
      );
    });
  }

  #usesImageAsset(block: BlockData, reference?: ImageAssetReference): boolean {
    if (this.#matchesReference(block, IMAGE_SOURCE_ID, IMAGE_ASSET_ID, reference)) return true;
    const fill =
      block.fillId == null ? undefined : this.context.callbacks.resolveBlock?.(block.fillId);
    return fill
      ? this.#matchesReference(fill, FILL_IMAGE_SOURCE_ID, FILL_IMAGE_ASSET_ID, reference)
      : false;
  }

  showTransformer(blockIds: number[], blockType?: string): void {
    const context = this.context;
    if (context.imageFillCrop?.isActive()) {
      this.hideTransformer();
      return;
    }
    this.#selectedBlockIds = [...blockIds];
    this.#selectedBlockType = blockType;
    this.applyGroupContext();
    this.#renderTransformerSelection();
  }

  #renderTransformerSelection(): void {
    const context = this.context;
    if (!context.canvasInteractionEnabled || context.imageFillCrop?.isActive()) {
      context.transformer.nodes([]);
      context.uiLayer.batchDraw();
      return;
    }
    const nodes = this.#selectedBlockIds
      .filter((id) => context.callbacks?.resolveCapabilities?.(id)?.selectable !== false)
      .map((id) => context.nodeMap.get(id))
      .filter((node): node is Konva.Node => !!node && node.isVisible());
    const isOutlineOnlyPage = this.#selectedBlockType === "page" && this.pageView.isContinuous();
    const isGroup = this.#selectedBlockType === "group";
    const canResize = canResizeSelection(
      this.#selectedBlockIds,
      context.callbacks.resolveBlock,
      context.callbacks.resolveCapabilities,
    );
    context.hoverOutline.hide();
    context.transformer.nodes(nodes);
    context.transformer.enabledAnchors(
      isOutlineOnlyPage || !canResize
        ? []
        : isGroup
          ? ["top-left", "top-right", "bottom-left", "bottom-right"]
          : [
              "top-left",
              "top-right",
              "bottom-left",
              "bottom-right",
              "middle-left",
              "middle-right",
              "top-center",
              "bottom-center",
            ],
    );
    context.transformer.keepRatio(true);
    context.transformer.flipEnabled(!isGroup && !isOutlineOnlyPage);
    context.transformer.rotateEnabled(
      !isOutlineOnlyPage &&
        this.#selectedBlockIds.every(
          (id) => context.callbacks?.resolveCapabilities?.(id)?.rotatable !== false,
        ),
    );
    context.transformer.listening(!isOutlineOnlyPage);
    context.transformer._bindHoverEvents?.();
    context.transformer.forceUpdate?.();
    context.uiLayer.batchDraw();
  }

  hideTransformer(): void {
    this.#selectedBlockIds = [];
    this.#selectedBlockType = undefined;
    this.applyGroupContext();
    const transformer = this.context.transformer;
    if (!transformer) return;
    transformer.nodes([]);
    this.context.uiLayer.batchDraw();
  }

  getSelectedBlockScreenRect(): { x: number; y: number; width: number; height: number } | null {
    const transformer = this.context.transformer;
    if (!transformer || transformer.nodes().length === 0) return null;
    const rect = transformer.getClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }

  getBlockScreenRect(
    blockId: number,
  ): { x: number; y: number; width: number; height: number } | null {
    const node = this.context.nodeMap.get(blockId);
    if (!node?.isVisible()) return null;
    const rect = node.getClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  }

  getBlockScreenTransform(
    blockId: number,
  ): { a: number; b: number; c: number; d: number; e: number; f: number } | null {
    const node = this.context.nodeMap.get(blockId);
    return node?.isVisible() ? getNodeScreenTransform(node) : null;
  }
}
