import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import { EditxEngine } from "./editx-engine";
import { ImageAssetAPI, ImageAssetError } from "./image-asset";

describe("ImageAssetAPI", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("does not collide when NUL-separated identity pairs differ", async () => {
    const resolver = vi.fn(({ sourceId, assetId }) => ({ url: `${sourceId}|${assetId}` }));
    const api = new ImageAssetAPI();
    api.setResolver(resolver);

    await expect(api.resolve({ sourceId: "a", assetId: "b\0c" })).resolves.toBe("a|b\0c");
    await expect(api.resolve({ sourceId: "a\0b", assetId: "c" })).resolves.toBe("a\0b|c");
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it("resolves URLs once and exposes explicit state", async () => {
    const api = new ImageAssetAPI();
    const resolver = vi.fn().mockResolvedValue({ url: "https://cdn.test/signed" });
    api.setResolver(resolver);
    const reference = { sourceId: "catalog", assetId: "1" };

    await expect(api.resolve(reference)).resolves.toBe("https://cdn.test/signed");
    await expect(api.resolve(reference)).resolves.toBe("https://cdn.test/signed");
    expect(resolver).toHaveBeenCalledOnce();
    expect(api.getState(reference)).toEqual({
      status: "ready",
      url: "https://cdn.test/signed",
    });
  });

  it("invalidates stale byte resolutions and revokes only owned object URLs", async () => {
    const create = vi.fn().mockReturnValue("blob:owned");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const api = new ImageAssetAPI();
    api.setResolver(() => ({ bytes: new Uint8Array([1, 2, 3]), mimeType: "image/png" }));
    const reference = { sourceId: "uploads", assetId: "a" };

    await expect(api.resolve(reference)).resolves.toBe("blob:owned");
    api.invalidate(reference);
    expect(revoke).toHaveBeenCalledWith("blob:owned");
    expect(api.getState(reference)).toEqual({ status: "idle" });
  });

  it("aborts and rejects a stale resolution without creating an object URL", async () => {
    const create = vi.fn();
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    let release!: (value: { bytes: Uint8Array }) => void;
    let signal!: AbortSignal;
    const api = new ImageAssetAPI();
    api.setResolver((_reference, nextSignal) => {
      signal = nextSignal;
      return new Promise((resolve) => {
        release = resolve;
      });
    });
    const reference = { sourceId: "uploads", assetId: "stale" };
    const pending = api.resolve(reference);
    await Promise.resolve();

    api.invalidate(reference);
    expect(signal.aborted).toBe(true);
    release({ bytes: new Uint8Array([1]) });

    await expect(pending).rejects.toMatchObject({ code: "DISPOSED" });
    expect(create).not.toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalled();
  });

  it("uses typed failures for missing resolvers and disposal", async () => {
    const api = new ImageAssetAPI();
    const reference = { sourceId: "source", assetId: "asset" };
    await expect(api.resolve(reference)).rejects.toMatchObject({ code: "NO_RESOLVER" });
    api.dispose();
    expect(() => api.resolve(reference)).toThrow(ImageAssetError);
  });

  it("retains typed invalid-result failures in runtime state", async () => {
    const api = new ImageAssetAPI();
    api.setResolver(() => ({ url: "" }));
    const reference = { sourceId: "source", assetId: "invalid" };

    await expect(api.resolve(reference)).rejects.toMatchObject({ code: "INVALID_RESULT" });
    expect(api.getState(reference)).toMatchObject({
      status: "error",
      error: { code: "INVALID_RESULT" },
    });
  });

  it("retries failures and asks the renderer to resync invalidated references", async () => {
    const api = new ImageAssetAPI();
    const resolver = vi
      .fn()
      .mockRejectedValueOnce(new Error("temporary"))
      .mockResolvedValueOnce({ url: "https://cdn.test/retry" });
    api.setResolver(resolver);
    const reference = { sourceId: "source", assetId: "retry" };

    await expect(api.resolve(reference)).rejects.toMatchObject({ code: "RESOLUTION_FAILED" });
    await expect(api.resolve(reference)).resolves.toBe("https://cdn.test/retry");

    const renderer = createMockRenderer();
    renderer.invalidateImageAsset = vi.fn();
    const engine = new EditxEngine({ renderer });
    engine.imageAsset.invalidate(reference);
    expect(renderer.invalidateImageAsset).toHaveBeenCalledExactlyOnceWith(reference);
  });
});
