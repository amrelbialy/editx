import type { BlockData } from "./block/block.types";
import { getDocumentRootSceneId } from "./document-state";
import type { BlockExportOptions, ExportOptions } from "./editor-types";
import type { EngineCore } from "./engine-core";
import { normalizePageExportOptions, validateBlockExportOptions } from "./export-options";
import { ImageAssetError } from "./image-asset";
import { PageExportError } from "./page-export-error";
import { readPageProperties, requireScenePage } from "./page-properties";
import {
  captureRasterExport,
  hasStableRasterAssets,
  pinRasterAssets,
  type RasterExportSnapshot,
} from "./raster-export-snapshot";
import {
  hasExactRasterTypefaces,
  hasRasterTypefaces,
  pinRasterTypefaces,
} from "./raster-export-typefaces";
import { StableAssetExportError, type StableAssetExportScope } from "./stable-asset-export";
import { TypefaceError } from "./typeface";

const DOCUMENT_PREVIEW_MAX_EDGE = 512;

export async function exportPage(
  engine: EngineCore,
  pageId: number,
  options?: ExportOptions,
): Promise<Blob> {
  requirePageForExport(engine, pageId);
  const normalized = normalizePageExportOptions(options);
  const snapshot = captureRasterExport([pageId], (id) => engine._getBlockStore().get(id));
  return exportCapturedPage(engine, pageId, snapshot, normalized, "page");
}

export async function exportCapturedPage(
  engine: EngineCore,
  pageId: number,
  snapshot: RasterExportSnapshot,
  normalized: Readonly<Required<ExportOptions>>,
  scope: StableAssetExportScope,
): Promise<Blob> {
  const renderer = engine.getRenderer();
  const stable = hasStableRasterAssets(snapshot);
  const exactFonts = hasExactRasterTypefaces(snapshot);
  if (!renderer) {
    if (stable) throw new StableAssetExportError(scope, pageId);
    throw new PageExportError("NO_RENDERER", pageId, "no renderer attached");
  }
  if ((stable || exactFonts) && !renderer.exportPageSnapshot) {
    throw new StableAssetExportError(scope, pageId);
  }
  if (!stable && !renderer.exportPage && !renderer.exportPageSnapshot) {
    throw new PageExportError(
      "UNSUPPORTED_RENDERER",
      pageId,
      "renderer does not support page export",
    );
  }

  let pinned: Awaited<ReturnType<typeof pinRasterAssets>> | undefined;
  let pinnedFonts: Awaited<ReturnType<typeof pinRasterTypefaces>> | undefined;
  try {
    if (hasRasterTypefaces(snapshot)) {
      pinnedFonts = await pinRasterTypefaces(snapshot, (reference) =>
        engine.typeface.acquire(reference),
      );
      snapshot = pinnedFonts.snapshot;
    }
    if (stable) {
      pinned = await pinRasterAssets(snapshot, (reference) =>
        engine.imageAsset._acquire(reference),
      );
      return await renderer.exportPageSnapshot!(pageId, pinned.snapshot, normalized);
    }
    if (renderer.exportPageSnapshot) {
      return await renderer.exportPageSnapshot(pageId, snapshot, normalized);
    }
    return await renderer.exportPage!(pageId, normalized);
  } catch (cause) {
    if (cause instanceof PageExportError) throw cause;
    if (cause instanceof ImageAssetError) {
      throw new PageExportError("IMAGE_LOAD_FAILED", pageId, cause.message, {
        resource: `${cause.reference.sourceId}/${cause.reference.assetId}`,
        cause,
      });
    }
    if (cause instanceof TypefaceError) {
      throw new PageExportError("FONT_LOAD_FAILED", pageId, cause.message, {
        resource: `${cause.reference.sourceId}/${cause.reference.typefaceId}/${cause.reference.faceId}`,
        cause,
      });
    }
    throw new PageExportError(
      "RENDER_FAILED",
      pageId,
      cause instanceof Error ? cause.message : "rendering failed",
      { cause },
    );
  } finally {
    pinned?.release();
    pinnedFonts?.release();
  }
}

export async function exportDocumentPreview(engine: EngineCore): Promise<Blob | null> {
  const rootSceneId = getDocumentRootSceneId(engine);
  if (rootSceneId === null) return null;
  const store = engine._getBlockStore();
  const scene = store.get(rootSceneId);
  let pageId: number | undefined;
  const seen = new Set<number>();
  for (const childId of scene?.children ?? []) {
    const child = store.get(childId);
    if (!child || child.parentId !== rootSceneId || seen.has(childId)) {
      throw new PageExportError("RENDER_FAILED", childId, "invalid authored root graph");
    }
    seen.add(childId);
    if (pageId === undefined && child.type === "page") pageId = childId;
  }
  if (pageId === undefined) return null;
  let snapshot = captureRasterExport([pageId], (id) => store.get(id));
  const renderer = engine.getRenderer();
  if (!renderer?.exportDocumentPreview && !renderer?.exportPageSnapshot) {
    if (hasStableRasterAssets(snapshot) || hasExactRasterTypefaces(snapshot))
      throw new StableAssetExportError("preview", pageId);
    return null;
  }

  try {
    const page = requireScenePage(store, rootSceneId, pageId);
    const { width, height } = readPageProperties(page);
    const pixelRatio = Math.min(1, DOCUMENT_PREVIEW_MAX_EDGE / Math.max(width, height));
    const options = Object.freeze({ format: "png" as const, quality: 0.92, pixelRatio });
    let pinned: Awaited<ReturnType<typeof pinRasterAssets>> | undefined;
    let pinnedFonts: Awaited<ReturnType<typeof pinRasterTypefaces>> | undefined;
    try {
      if (hasRasterTypefaces(snapshot)) {
        pinnedFonts = await pinRasterTypefaces(snapshot, (reference) =>
          engine.typeface.acquire(reference),
        );
        snapshot = pinnedFonts.snapshot;
      }
      if (hasStableRasterAssets(snapshot)) {
        if (!renderer.exportPageSnapshot) throw new StableAssetExportError("preview", pageId);
        pinned = await pinRasterAssets(snapshot, (reference) =>
          engine.imageAsset._acquire(reference),
        );
        const stableBlob = await renderer.exportPageSnapshot(pageId, pinned.snapshot, options);
        if (stableBlob.type !== "image/png")
          throw new Error(`received ${stableBlob.type || "an untyped blob"}`);
        return stableBlob;
      }
      if (renderer.exportPageSnapshot) {
        const snapshotBlob = await renderer.exportPageSnapshot(pageId, snapshot, options);
        if (snapshotBlob.type !== "image/png")
          throw new Error(`received ${snapshotBlob.type || "an untyped blob"}`);
        return snapshotBlob;
      }
      const blob = await renderer.exportDocumentPreview!(pageId, options);
      if (blob.type !== "image/png") throw new Error(`received ${blob.type || "an untyped blob"}`);
      return blob;
    } finally {
      pinned?.release();
      pinnedFonts?.release();
    }
  } catch (cause) {
    if (cause instanceof PageExportError) throw cause;
    if (cause instanceof StableAssetExportError) throw cause;
    if (cause instanceof ImageAssetError) {
      throw new PageExportError("IMAGE_LOAD_FAILED", pageId, cause.message, {
        resource: `${cause.reference.sourceId}/${cause.reference.assetId}`,
        cause,
      });
    }
    if (cause instanceof TypefaceError) {
      throw new PageExportError("FONT_LOAD_FAILED", pageId, cause.message, {
        resource: `${cause.reference.sourceId}/${cause.reference.typefaceId}/${cause.reference.faceId}`,
        cause,
      });
    }
    throw new PageExportError(
      "RENDER_FAILED",
      pageId,
      cause instanceof Error ? cause.message : "rendering failed",
      { cause },
    );
  }
}

export function requirePageForExport(engine: EngineCore, pageId: number): BlockData {
  const sceneId = engine.getActiveScene();
  try {
    return requireScenePage(engine._getBlockStore(), sceneId, pageId);
  } catch (cause) {
    throw new PageExportError(
      sceneId === null ? "NO_ACTIVE_SCENE" : "PAGE_NOT_FOUND",
      pageId,
      cause instanceof Error ? cause.message : "Invalid page",
      { cause },
    );
  }
}

export async function exportScene(engine: EngineCore, options?: ExportOptions): Promise<Blob> {
  const sceneId = engine.getActiveScene();
  const renderer = engine.getRenderer();
  const normalized = normalizePageExportOptions(options);
  if (sceneId === null) {
    if (!renderer) throw new Error("Cannot export: no renderer attached");
    return renderer.exportScene(normalized);
  }
  const snapshot = captureRasterExport([sceneId], (id) => engine._getBlockStore().get(id));
  if (!renderer) {
    if (hasStableRasterAssets(snapshot)) throw new StableAssetExportError("scene", sceneId);
    throw new Error("Cannot export: no renderer attached");
  }
  const stable = hasStableRasterAssets(snapshot);
  const exactFonts = hasExactRasterTypefaces(snapshot);
  if ((stable || exactFonts) && !renderer.exportSceneSnapshot)
    throw new StableAssetExportError("scene", sceneId);
  const pinnedFonts = await pinRasterTypefaces(snapshot, (reference) =>
    engine.typeface.acquire(reference),
  );
  let pinned: Awaited<ReturnType<typeof pinRasterAssets>> | undefined;
  try {
    pinned = stable
      ? await pinRasterAssets(pinnedFonts.snapshot, (reference) =>
          engine.imageAsset._acquire(reference),
        )
      : undefined;
    if (renderer.exportSceneSnapshot)
      return await renderer.exportSceneSnapshot(
        pinned?.snapshot ?? pinnedFonts.snapshot,
        normalized,
      );
    return await renderer.exportScene(normalized);
  } finally {
    pinned?.release();
    pinnedFonts.release();
  }
}

export async function exportBlock(
  engine: EngineCore,
  blockId: number,
  options: BlockExportOptions,
): Promise<Blob> {
  const block = engine._getBlockStore().get(blockId);
  if (!block) throw new Error(`Cannot export: block ${blockId} does not exist`);
  if (!["graphic", "text", "image", "group"].includes(block.type)) {
    throw new Error(`Cannot export unsupported block type: ${block.type}`);
  }
  validateBlockExportOptions(options);
  const store = engine._getBlockStore();
  const contextIds: number[] = [];
  for (let parentId = block.parentId; parentId !== null; ) {
    contextIds.push(parentId);
    parentId = store.get(parentId)?.parentId ?? null;
  }
  const snapshot = captureRasterExport([blockId], (id) => store.get(id), contextIds);
  const renderer = engine.getRenderer();
  if (!renderer) {
    if (hasStableRasterAssets(snapshot)) throw new StableAssetExportError("block", blockId);
    throw new Error("Cannot export: no renderer attached");
  }
  const normalized = {
    ...options,
    padding: options.padding ?? 0,
    pixelRatio: options.pixelRatio ?? 1,
  };
  const stable = hasStableRasterAssets(snapshot);
  const exactFonts = hasExactRasterTypefaces(snapshot);
  if ((stable || exactFonts) && !renderer.exportBlockSnapshot)
    throw new StableAssetExportError("block", blockId);
  const pinnedFonts = await pinRasterTypefaces(snapshot, (reference) =>
    engine.typeface.acquire(reference),
  );
  let pinned: Awaited<ReturnType<typeof pinRasterAssets>> | undefined;
  try {
    pinned = stable
      ? await pinRasterAssets(pinnedFonts.snapshot, (reference) =>
          engine.imageAsset._acquire(reference),
        )
      : undefined;
    if (renderer.exportBlockSnapshot)
      return await renderer.exportBlockSnapshot(
        blockId,
        pinned?.snapshot ?? pinnedFonts.snapshot,
        normalized,
      );
    engine.renderDirty();
    return await renderer.exportBlock(blockId, normalized);
  } finally {
    pinned?.release();
    pinnedFonts.release();
  }
}
