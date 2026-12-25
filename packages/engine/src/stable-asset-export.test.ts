import { describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import { EditxEngine } from "./editx-engine";
import { StableAssetExportError } from "./stable-asset-export";

describe("stable asset export boundary", () => {
  it("rejects every affected export before stale pixels can be returned", async () => {
    const engine = new EditxEngine({ renderer: undefined });
    await engine.scene.create();
    const page = engine.getActivePage()!;
    const image = engine.block.create("image");
    engine.block.appendChild(page, image);
    engine.block.setImageSource(image, {
      type: "asset",
      sourceId: "catalog",
      assetId: "photo",
    });

    await expect(engine.exportScene()).rejects.toBeInstanceOf(StableAssetExportError);
    await expect(engine.exportPage(page)).rejects.toBeInstanceOf(StableAssetExportError);
    await expect(engine.exportPageThumbnail(page)).rejects.toBeInstanceOf(StableAssetExportError);
    await expect(engine.exportBlock(image, { width: 20, height: 20 })).rejects.toBeInstanceOf(
      StableAssetExportError,
    );
    await expect(engine.document.exportPreview()).rejects.toBeInstanceOf(StableAssetExportError);
  });

  it("preserves typed preview adapter rejection and stable resolution failures", async () => {
    const legacyRenderer = createMockRenderer();
    legacyRenderer.exportDocumentPreview = vi
      .fn()
      .mockResolvedValue(new Blob([], { type: "image/png" }));
    const { exportPageSnapshot: _snapshot, ...renderer } = legacyRenderer;
    const unsupported = new EditxEngine({ renderer });
    await unsupported.scene.create();
    const unsupportedPage = unsupported.getActivePage()!;
    const unsupportedImage = unsupported.block.create("image");
    unsupported.block.appendChild(unsupportedPage, unsupportedImage);
    unsupported.block.setImageSource(unsupportedImage, {
      type: "asset",
      sourceId: "catalog",
      assetId: "photo",
    });
    await expect(unsupported.document.exportPreview()).rejects.toBeInstanceOf(
      StableAssetExportError,
    );

    const snapshotRenderer = createMockRenderer();
    snapshotRenderer.exportPageSnapshot = vi.fn();
    const missing = new EditxEngine({
      renderer: snapshotRenderer,
      imageAssetResolver: () => Promise.reject(new Error("gone")),
    });
    await missing.scene.create();
    const missingPage = missing.getActivePage()!;
    const missingImage = missing.block.create("image");
    missing.block.appendChild(missingPage, missingImage);
    missing.block.setImageSource(missingImage, {
      type: "asset",
      sourceId: "library",
      assetId: "missing",
    });
    await expect(missing.document.exportPreview()).rejects.toMatchObject({
      code: "IMAGE_LOAD_FAILED",
      pageId: missingPage,
      resource: "library/missing",
    });
  });
});

describe("stable asset snapshot export", () => {
  it("pins resolution to captured committed blocks across concurrent mutation", async () => {
    let release!: (value: { url: string }) => void;
    const resolution = new Promise<{ url: string }>((resolve) => {
      release = resolve;
    });
    const renderer = createMockRenderer();
    renderer.exportPageSnapshot = vi.fn().mockResolvedValue(new Blob([], { type: "image/png" }));
    const engine = new EditxEngine({ renderer, imageAssetResolver: () => resolution });
    await engine.scene.create();
    const page = engine.getActivePage()!;
    const image = engine.block.create("image");
    engine.block.appendChild(page, image);
    engine.block.setImageSource(image, { type: "asset", sourceId: "library", assetId: "old" });

    const exporting = engine.exportPage(page);
    engine.block.setImageSource(image, { type: "url", url: "new.png" });
    release({ url: "pinned.png" });
    await exporting;

    const snapshot = vi.mocked(renderer.exportPageSnapshot).mock.calls[0][1];
    expect(snapshot.blocks.get(image)?.properties).toMatchObject({
      "image/sourceId": "library",
      "image/assetId": "old",
      "image/src": "pinned.png",
    });
  });
});
