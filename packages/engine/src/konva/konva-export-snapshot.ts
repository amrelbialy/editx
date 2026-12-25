import Konva from "konva";
import type { BlockData } from "../block/block.types";
import { PAGE_HEIGHT, PAGE_WIDTH } from "../block/property-keys";
import type { BlockExportOptions, ExportOptions } from "../editor-types";
import type { RasterExportSnapshot } from "../raster-export-snapshot";
import { exportScene } from "./konva-export";
import { exportBlockNode } from "./konva-export-block";
import { KonvaNodeFactory } from "./konva-node-factory";

export async function exportBlockSnapshot(
  blockId: number,
  snapshot: RasterExportSnapshot,
  options: BlockExportOptions,
): Promise<Blob> {
  const stage = createStage(options.width, options.height);
  const layer = new Konva.Layer({ listening: false });
  stage.add(layer);
  try {
    const node = buildSnapshotNode(blockId, snapshot, stage, layer, true);
    return await exportBlockNode(node, layer, options);
  } finally {
    stage.destroy();
  }
}

export async function exportSceneSnapshot(
  snapshot: RasterExportSnapshot,
  options: Readonly<Required<ExportOptions>>,
): Promise<Blob> {
  const scene = snapshot.blocks.get(snapshot.rootIds[0]);
  if (!scene || scene.type !== "scene") throw new Error("Scene export snapshot has no scene root");
  const pages = scene.children
    .map((id) => snapshot.blocks.get(id))
    .filter((block): block is BlockData => block?.type === "page");
  const legacy = pages[pages.length - 1];
  if (!legacy) throw new Error("Scene export snapshot has no page");
  const width = (legacy.properties[PAGE_WIDTH] as number) ?? 1080;
  const height = (legacy.properties[PAGE_HEIGHT] as number) ?? 1080;
  const stage = createStage(width, height);
  const content = new Konva.Layer({ listening: false });
  const ui = new Konva.Layer({ listening: false });
  stage.add(content, ui);
  try {
    for (const page of pages) buildSnapshotNode(page.id, snapshot, stage, content);
    await waitForSnapshotNodes(content);
    content.draw();
    return await exportScene(stage, content, ui, { width, height }, options);
  } finally {
    stage.destroy();
  }
}

function buildSnapshotNode(
  blockId: number,
  snapshot: RasterExportSnapshot,
  stage: Konva.Stage,
  parent: Konva.Container,
  includeAncestors = false,
): Konva.Node {
  const factory = new KonvaNodeFactory(stage, null);
  const resolve = (id: number) => snapshot.blocks.get(id);
  const add = (id: number, owner: Konva.Container): Konva.Node => {
    const block = resolve(id);
    if (!block) throw new Error(`Raster export block ${id} not found`);
    const node = factory.createNode(id, block, { onDragEnd() {}, onTransformEnd() {} }, resolve);
    if (!node) throw new Error(`No renderer for raster export block ${id}`);
    owner.add(node);
    factory.updateNode(node, block, resolve);
    node.listening(false);
    node.draggable(false);
    if (node instanceof Konva.Container) {
      for (const childId of block.children) add(childId, node);
    }
    return node;
  };
  const root = add(blockId, parent);
  if (!includeAncestors) return root;
  let branch = root as Konva.Shape | Konva.Group;
  let parentId = snapshot.blocks.get(blockId)?.parentId ?? null;
  while (parentId !== null) {
    const block = snapshot.blocks.get(parentId);
    if (!block) break;
    const shell = factory.createNode(
      parentId,
      block,
      { onDragEnd() {}, onTransformEnd() {} },
      resolve,
    );
    if (!(shell instanceof Konva.Group)) break;
    factory.updateNode(shell, block, resolve);
    branch.remove();
    shell.add(branch);
    parent.add(shell);
    branch = shell;
    parentId = block.parentId;
  }
  return root;
}

function createStage(width: number, height: number): Konva.Stage {
  return new Konva.Stage({ container: document.createElement("div"), width, height });
}

async function waitForSnapshotNodes(node: Konva.Node): Promise<void> {
  await node.getAttr("__imageReady");
  await node.getAttr("__fillImageReady");
  const error = node.getAttr("__imageLoadError") ?? node.getAttr("__fillImageLoadError");
  if (error) throw error;
  if (node instanceof Konva.Container) {
    await Promise.all(node.getChildren().map((child) => waitForSnapshotNodes(child)));
  }
}
