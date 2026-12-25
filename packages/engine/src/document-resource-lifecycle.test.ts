import { describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import { EditxEngine } from "./editx-engine";

const png = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=",
  ),
  (value) => value.charCodeAt(0),
);

async function portable(sourceId: string, assetId: string) {
  const engine = new EditxEngine({
    imageAssetResolver: () => ({
      bytes: png,
      mimeType: "image/png",
    }),
  });
  await engine.scene.create();
  const image = engine.block.create("image");
  engine.block.appendChild(engine.getActivePage()!, image);
  engine.block.setImageSource(image, { type: "asset", sourceId, assetId });
  return engine.document.saveToPortableArchive();
}

describe("document archive resource lifecycle", () => {
  it("commits staged resources before renderer setup and retains them after renderer failure", async () => {
    const first = await portable("old", "asset");
    const second = await portable("new", "asset");
    const renderer = createMockRenderer();
    const target = new EditxEngine({ renderer });
    await target.document.loadFromArchive(first.bytes);
    const replace = vi.spyOn(target.imageAsset, "_setArchiveResources");
    vi.mocked(renderer.createScene).mockImplementationOnce(async () => {
      expect(replace).toHaveBeenCalledOnce();
      const resolved = await target.imageAsset._resolveForArchive({
        sourceId: "new",
        assetId: "asset",
      });
      expect(resolved.bytes).toEqual(png);
      throw new Error("renderer setup failed");
    });

    await expect(target.document.loadFromArchive(second.bytes)).rejects.toThrow(
      "renderer setup failed",
    );
    await expect(
      target.imageAsset._resolveForArchive({ sourceId: "old", assetId: "asset" }),
    ).rejects.toMatchObject({ code: "NO_RESOLVER" });
    await expect(
      target.imageAsset._resolveForArchive({ sourceId: "new", assetId: "asset" }),
    ).resolves.toMatchObject({ bytes: expect.any(Uint8Array) });
  });

  it("clears stale archive resources for string loads and newly authored scenes", async () => {
    const archive = await portable("archive", "asset");
    const target = new EditxEngine();
    await target.document.loadFromArchive(archive.bytes);
    const json = target.document.saveToString();
    await target.document.loadFromString(json);
    await expect(
      target.imageAsset._resolveForArchive({ sourceId: "archive", assetId: "asset" }),
    ).rejects.toMatchObject({ code: "NO_RESOLVER" });

    await target.document.loadFromArchive(archive.bytes);
    await target.scene.create();
    await expect(
      target.imageAsset._resolveForArchive({ sourceId: "archive", assetId: "asset" }),
    ).rejects.toMatchObject({ code: "NO_RESOLVER" });
  });
});
