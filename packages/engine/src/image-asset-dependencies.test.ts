import { beforeEach, describe, expect, it, vi } from "vitest";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({ probeImageUrl: vi.fn() }));

describe("image asset dependency reports", () => {
  beforeEach(() => {
    vi.mocked(probeImageUrl).mockResolvedValue(undefined);
  });

  it("deduplicates collision-safe identities and preserves deterministic usages by scope", async () => {
    const engine = new EditxEngine({ imageAssetResolver: ({ assetId }) => ({ url: assetId }) });
    await engine.scene.create();
    const page = engine.getActivePage()!;
    const first = engine.block.create("image");
    const second = engine.block.create("image");
    const third = engine.block.create("image");
    for (const id of [first, second, third]) engine.block.appendChild(page, id);
    engine.block.setImageSource(first, { type: "asset", sourceId: "a", assetId: "b\0c" });
    engine.block.setImageSource(second, { type: "asset", sourceId: "a\0b", assetId: "c" });
    engine.block.setImageSource(third, { type: "asset", sourceId: "a", assetId: "b\0c" });

    const report = await engine.imageAsset.getDependencyReport({ type: "pages", pageIds: [page] });

    expect(report.dependencies).toHaveLength(2);
    expect(report.dependencies[0]).toMatchObject({
      type: "asset",
      reference: { sourceId: "a", assetId: "b\0c" },
      usages: [{ blockId: first }, { blockId: third }],
    });
    expect(report.dependencies[1]).toMatchObject({
      type: "asset",
      reference: { sourceId: "a\0b", assetId: "c" },
      usages: [{ blockId: second }],
    });
    expect(
      (await engine.imageAsset.getDependencyReport({ type: "block", blockId: second }))
        .dependencies,
    ).toHaveLength(1);
    expect(report.used).toEqual(report.dependencies);
    expect(report.missing).toEqual([]);
    expect(engine.canUndo()).toBe(true);
  });

  it("reports stable resolution and direct URL decode failures without document writes", async () => {
    const engine = new EditxEngine({
      imageAssetResolver: ({ assetId }) =>
        assetId === "missing" ? Promise.reject(new Error("gone")) : { url: "stable.png" },
    });
    await engine.scene.create();
    const page = engine.getActivePage()!;
    const stable = engine.block.create("image");
    const direct = engine.block.create("image");
    engine.block.appendChild(page, stable);
    engine.block.appendChild(page, direct);
    engine.block.setImageSource(stable, {
      type: "asset",
      sourceId: "library",
      assetId: "missing",
    });
    engine.block.setImageSource(direct, { type: "url", url: "broken.png" });
    vi.mocked(probeImageUrl).mockRejectedValueOnce(new Error("decode"));
    const before = engine.scene.saveToString();
    const canUndo = engine.canUndo();

    const report = await engine.imageAsset.getDependencyReport({ type: "document" });

    expect(report.used).toEqual([]);
    expect(report.missing.map(({ error }) => error.code)).toEqual([
      "RESOLUTION_FAILED",
      "DECODE_FAILED",
    ]);
    expect(report.results.map(({ status }) => status)).toEqual(["missing", "missing"]);
    expect(engine.scene.saveToString()).toBe(before);
    expect(engine.canUndo()).toBe(canUndo);
  });
});
