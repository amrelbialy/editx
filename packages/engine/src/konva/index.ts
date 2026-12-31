import { BlockCapabilityError } from "../block/block-capabilities";
import { POSITION_X, SIZE_HEIGHT, SIZE_WIDTH, TEXT_ALIGN } from "../block/property-keys";
import { EditxEngine } from "../editx-engine";
import type { ImageAssetResolver } from "../image-asset";
import type { TypefaceDefinition, TypefaceResolver } from "../typeface";
import { setDerivedProperty } from "./konva-derived-property";
import { modelCapabilityResolver } from "./konva-group-interaction";
import { KonvaRendererAdapter } from "./konva-renderer-adapter";
import { commitBlockTransform } from "./konva-transform-commit";

export { KonvaCropOverlay } from "./konva-crop-overlay";
export { KonvaRendererAdapter } from "./konva-renderer-adapter";
export type { TextEditingOverlayOptions } from "./text-editing-overlay";
export { mountTextEditingOverlay } from "./text-editing-overlay";

/** Create a EditxEngine with a Konva renderer attached to the given DOM container. */
export async function createEngine(opts: {
  container: HTMLElement;
  imageAssetResolver?: ImageAssetResolver;
  typefaceResolver?: TypefaceResolver;
  typefaces?: readonly TypefaceDefinition[];
}): Promise<EditxEngine> {
  const adapter = new KonvaRendererAdapter();
  await adapter.init(opts.container);

  const engine = new EditxEngine({
    renderer: adapter,
    imageAssetResolver: opts.imageAssetResolver,
    typefaceResolver: opts.typefaceResolver,
    typefaces: opts.typefaces,
  });

  adapter.onPagePointerDown = (pageId) => {
    if (engine.getActivePage() !== pageId) engine.scene.setActivePage(pageId);
  };
  adapter.onBlockClick = (blockId, event) => {
    const store = engine._getBlockStore();
    const blockType = store.getType(blockId);
    if (blockType === "page") {
      engine.block._clearGroupContext();
      engine.block.select(blockId);
      return;
    }
    const hasSelectedPage = engine.block
      .findAllSelected()
      .some((selectedId) => store.getType(selectedId) === "page");
    if (hasSelectedPage) {
      engine.block.select(blockId);
      return;
    }
    if (event.additive) {
      // Marquee selection always adds hit blocks to the current selection.
      engine.block.setSelected(blockId, true);
    } else if (event.shiftKey) {
      // Shift-click on a single block toggles its membership.
      engine.block.setSelected(blockId, !engine.block.isSelected(blockId));
    } else {
      // A plain click on a block OUTSIDE the active context exits the context.
      if (!event.insideContext && engine.block.getGroupContext().length > 0) {
        engine.block._clearGroupContext();
      }
      engine.block.select(blockId);
    }
  };
  adapter.onMarqueeSelect = (ids) => {
    const store = engine._getBlockStore();
    const replace = engine.block.findAllSelected().some((id) => store.getType(id) === "page");
    engine.block._selectMarquee(ids, replace);
  };
  adapter.onBlockDblClick = (blockId, screenPos) =>
    engine.emit("block:dblclick", blockId, screenPos);
  adapter.onEnterGroup = (groupId, childId) => {
    engine.block.enterGroup(groupId);
    if (childId != null) {
      engine.block.select(childId);
    } else {
      engine.block.deselectAll();
    }
  };
  adapter.onStageClick = (worldPos) => {
    engine.block._clearGroupContext();
    engine.block.deselectAll();
    engine.emit("stage:click", worldPos);
  };
  adapter.onImageFillCropDismiss = () => {
    if (engine.editor.getImageFillCrop()) engine.editor.commitCrop();
  };
  engine.block.onGroupContextChanged((stack) => adapter.setGroupContext?.(stack));
  adapter.getSelectedBlockIds = () => engine.block.findAllSelected();
  adapter.onZoomChange = (zoom) => engine.emit("zoom:changed", zoom);
  adapter.onPanChange = (pan) => engine.emit("pan:changed", pan);
  adapter.onBlockTransform = (blockId, phase) =>
    engine.emit("block:transform", { block: blockId, phase });
  adapter.onBlockDragEnd = (blockId, x, y) => {
    const selected = engine.block.findAllSelected();
    const moving = selected.includes(blockId) && selected.length > 1 ? selected : [blockId];
    try {
      for (const id of moving) engine.block._assertCapability(id, "movable");
      const origin = engine.block.getPosition(blockId);
      const dx = x - origin.x;
      const dy = y - origin.y;
      engine.beginBatch();
      try {
        for (const id of moving) {
          const position = engine.block.getPosition(id);
          engine.block.setPosition(id, position.x + dx, position.y + dy);
        }
      } finally {
        engine.endBatch();
      }
    } catch (error) {
      syncBlocksFromModel(engine, moving);
      if (!(error instanceof BlockCapabilityError)) throw error;
    }
  };

  adapter.onBlockTransformEnd = (blockId, transform, anchorName) => {
    try {
      commitBlockTransform(engine, blockId, transform, anchorName);
    } catch (error) {
      syncBlocksFromModel(engine, collectTree(engine, blockId));
      if (!(error instanceof BlockCapabilityError)) throw error;
    }
  };

  adapter.onAutoSize = (blockId, computedHeight) => {
    const target = Math.max(computedHeight, 10);
    const current = engine.block.getFloat(blockId, SIZE_HEIGHT);
    if (Math.abs(current - target) <= 0.5) return;

    engine.beginSilent();
    engine.beginBatch();
    try {
      setDerivedProperty(engine, blockId, SIZE_HEIGHT, target);
      const parentId = engine.block.getParent(blockId);
      if (parentId != null) engine.block.refitGroupBounds(parentId);
    } finally {
      engine.endBatch();
      engine.endSilent();
    }
  };

  adapter.onAutoWidth = (blockId, computedWidth) => {
    const target = Math.max(computedWidth, 10);
    const current = engine.block.getFloat(blockId, SIZE_WIDTH);
    if (Math.abs(current - target) <= 0.5) return;

    // An auto-width box grows from its left edge, so centre/right aligned text
    // would visually drift as it resizes. Re-anchor x by the width delta so the
    // aligned edge stays put; "left" (the default) needs no move.
    const align = engine.block.getString(blockId, TEXT_ALIGN);
    const shift =
      align === "center" ? (current - target) / 2 : align === "right" ? current - target : 0;

    engine.beginSilent();
    engine.beginBatch();
    try {
      // Position and size move together inside one silent block: atomic on
      // screen, and no undo entry for either.
      if (shift !== 0) {
        setDerivedProperty(
          engine,
          blockId,
          POSITION_X,
          engine.block.getFloat(blockId, POSITION_X) + shift,
        );
      }
      setDerivedProperty(engine, blockId, SIZE_WIDTH, target);
      const parentId = engine.block.getParent(blockId);
      if (parentId != null) engine.block.refitGroupBounds(parentId);
    } finally {
      engine.endBatch();
      engine.endSilent();
    }
  };
  adapter.resolveBlock = (id) => engine._getBlockStore().get(id);
  adapter.resolveCapabilities = modelCapabilityResolver((id) =>
    engine.block.exists(id) ? engine.block.getEffectiveCapabilities(id) : undefined,
  );

  return engine;
}

function collectTree(engine: EditxEngine, rootId: number): number[] {
  const result: number[] = [];
  const visit = (id: number): void => {
    result.push(id);
    for (const child of engine.block.getChildren(id)) visit(child);
  };
  visit(rootId);
  return result;
}

function syncBlocksFromModel(engine: EditxEngine, ids: number[]): void {
  const renderer = engine.getRenderer();
  if (!renderer) return;
  const store = engine._getBlockStore();
  for (const id of ids) {
    const block = store.get(id);
    if (block) renderer.syncBlock(id, block);
  }
  const selected = engine.block.findAllSelected();
  if (selected.length > 0) {
    renderer.showTransformer(
      selected,
      selected.length === 1 ? engine.block.getType(selected[0]) : undefined,
    );
  }
  renderer.renderFrame();
}
