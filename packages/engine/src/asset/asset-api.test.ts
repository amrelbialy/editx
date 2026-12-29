import { describe, expect, it, vi } from "vitest";
import { EditxEngine } from "../editx-engine";
import { AssetAPI } from "./asset-api";
import type { ImageAssetSource } from "./asset-types";
import { installEditorPlugins } from "./editor-plugin";

function imageSource(id: string, overrides: Partial<ImageAssetSource> = {}): ImageAssetSource {
  return {
    kind: "image",
    id,
    label: id,
    list: () => ({ items: [{ id: `${id}-1`, label: "One" }] }),
    resolve: () => ({ url: `https://cdn.test/${id}` }),
    ...overrides,
  };
}

describe("AssetAPI", () => {
  it("registers, filters, lists, and removes sources with change notifications", async () => {
    const api = new AssetAPI();
    const listener = vi.fn();
    const unsubscribe = api.onSourcesChanged(listener);

    api.addSource(imageSource("media"));
    expect(api.getSources("image").map(({ id }) => id)).toEqual(["media"]);
    await expect(
      api.list("media", { signal: new AbortController().signal }),
    ).resolves.toMatchObject({ items: [{ id: "media-1" }] });
    expect(api.removeSource("media")).toBe(true);
    expect(api.removeSource("media")).toBe(false);
    unsubscribe();
    api.addSource(imageSource("other"));

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("rejects invalid, duplicate, unknown, and post-dispose usage with typed codes", async () => {
    const api = new AssetAPI();
    api.addSource(imageSource("media"));

    expect(() => api.addSource(imageSource(" "))).toThrow(
      expect.objectContaining({ code: "INVALID_SOURCE" }),
    );
    expect(() =>
      api.addSource({ ...imageSource("x"), kind: "video" } as unknown as ImageAssetSource),
    ).toThrow(expect.objectContaining({ code: "INVALID_SOURCE" }));
    expect(() => api.addSource(imageSource("media"))).toThrow(
      expect.objectContaining({ code: "DUPLICATE_SOURCE" }),
    );
    await expect(api.list("missing", { signal: new AbortController().signal })).rejects.toThrow(
      expect.objectContaining({ code: "UNKNOWN_SOURCE" }),
    );
    api.dispose();
    expect(() => api.addSource(imageSource("late"))).toThrow(
      expect.objectContaining({ code: "DISPOSED" }),
    );
  });
});

describe("engine.asset image resolution", () => {
  it("resolves references through registered sources before the fallback resolver", async () => {
    const fallback = vi.fn(() => ({ url: "https://cdn.test/fallback" }));
    const engine = new EditxEngine({ imageAssetResolver: fallback });
    engine.asset.addSource(imageSource("media"));

    await expect(engine.imageAsset.resolve({ sourceId: "media", assetId: "a" })).resolves.toBe(
      "https://cdn.test/media",
    );
    await expect(engine.imageAsset.resolve({ sourceId: "other", assetId: "a" })).resolves.toBe(
      "https://cdn.test/fallback",
    );
    engine.dispose();
  });

  it("retries references that failed before their source was registered", async () => {
    const engine = new EditxEngine();
    const reference = { sourceId: "late", assetId: "a" };

    await expect(engine.imageAsset.resolve(reference)).rejects.toMatchObject({
      code: "NO_RESOLVER",
    });
    engine.asset.addSource(imageSource("late"));

    expect(engine.imageAsset.getState(reference)).toEqual({ status: "idle" });
    await expect(engine.imageAsset.resolve(reference)).resolves.toBe("https://cdn.test/late");
    engine.dispose();
  });
});

describe("installEditorPlugins", () => {
  it("installs sequentially and rejects duplicate plugin ids before installing", async () => {
    const api = new AssetAPI();
    const order: string[] = [];
    const plugin = (id: string) => ({
      id,
      async install() {
        await Promise.resolve();
        order.push(id);
      },
    });

    await installEditorPlugins([plugin("a"), plugin("b")], { asset: api });
    await expect(installEditorPlugins([plugin("c"), plugin("c")], { asset: api })).rejects.toThrow(
      'Duplicate plugin id "c".',
    );

    expect(order).toEqual(["a", "b"]);
  });
});
