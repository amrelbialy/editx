import { describe, expect, it, vi } from "vitest";
import { EditxEngine } from "./editx-engine";
import { captureRasterExport, pinRasterAssets } from "./raster-export-snapshot";

describe("raster export asset acquisition", () => {
  it("waits for parallel acquisitions and releases late successes after a failure", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    const page = engine.getActivePage()!;
    const first = engine.block.create("image");
    const second = engine.block.create("image");
    engine.block.appendChild(page, first);
    engine.block.appendChild(page, second);
    engine.block.setImageSource(first, { type: "asset", sourceId: "source", assetId: "fail" });
    engine.block.setImageSource(second, { type: "asset", sourceId: "source", assetId: "late" });
    const snapshot = captureRasterExport([page], (id) => engine._getBlockStore().get(id));
    const release = vi.fn();
    let finishLate!: () => void;
    const late = new Promise<void>((resolve) => {
      finishLate = resolve;
    });
    const failure = new Error("missing");
    let settled = false;

    const pinning = pinRasterAssets(snapshot, async ({ assetId }) => {
      if (assetId === "fail") throw failure;
      await late;
      return { url: "late.png", release };
    }).finally(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    finishLate();
    await expect(pinning).rejects.toBe(failure);
    expect(release).toHaveBeenCalledOnce();
  });
});
