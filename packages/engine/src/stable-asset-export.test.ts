import { describe, expect, it } from "vitest";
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
});
