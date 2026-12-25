import { describe, expect, it, vi } from "vitest";
import { EditxEngine } from "../editx-engine";
import {
  CROP_ENABLED,
  CROP_HEIGHT,
  CROP_WIDTH,
  CROP_X,
  CROP_Y,
  IMAGE_ASSET_ID,
  IMAGE_SOURCE_ID,
  IMAGE_SRC,
} from "./property-keys";

describe("stable image sources", () => {
  it("replaces URL and asset identities atomically and restores crop on undo", () => {
    const engine = new EditxEngine({ renderer: undefined });
    const image = engine.block.create("image");
    engine.block.setString(image, IMAGE_SRC, "before.png");
    engine.block.setBool(image, CROP_ENABLED, true);
    engine.block.setFloat(image, CROP_X, 2);
    engine.block.setFloat(image, CROP_Y, 3);
    engine.block.setFloat(image, CROP_WIDTH, 20);
    engine.block.setFloat(image, CROP_HEIGHT, 30);
    engine.clearHistory();

    engine.block.setImageSource(image, {
      type: "asset",
      sourceId: "products",
      assetId: "sku-1",
    });

    expect(engine.block.getImageSource(image)).toEqual({
      type: "asset",
      sourceId: "products",
      assetId: "sku-1",
    });
    expect(engine.block.getString(image, IMAGE_SRC)).toBe("");
    expect(engine.block.getBool(image, CROP_ENABLED)).toBe(false);
    expect(engine.block.getFloat(image, CROP_WIDTH)).toBe(0);

    engine.undo();
    expect(engine.block.getImageSource(image)).toEqual({ type: "url", url: "before.png" });
    expect(engine.block.getBool(image, CROP_ENABLED)).toBe(true);
    expect(engine.block.getFloat(image, CROP_X)).toBe(2);
    expect(engine.block.getFloat(image, CROP_Y)).toBe(3);
    expect(engine.block.getFloat(image, CROP_WIDTH)).toBe(20);
    expect(engine.block.getFloat(image, CROP_HEIGHT)).toBe(30);
  });

  it("keeps redo after a no-op and legacy URL writes clear stable references", () => {
    const engine = new EditxEngine({ renderer: undefined });
    const image = engine.block.create("image");
    const asset = { type: "asset", sourceId: "source", assetId: "asset" } as const;
    engine.block.setImageSource(image, asset);
    engine.undo();
    expect(engine.canRedo()).toBe(true);

    engine.block.setImageSource(image, { type: "none" });
    expect(engine.canRedo()).toBe(true);
    engine.redo();
    engine.block.setString(image, IMAGE_SRC, "legacy.png");

    expect(engine.block.getString(image, IMAGE_SOURCE_ID)).toBe("");
    expect(engine.block.getString(image, IMAGE_ASSET_ID)).toBe("");
    expect(engine.block.getImageSource(image)).toEqual({ type: "url", url: "legacy.png" });
  });

  it("serializes authored references without resolved runtime data", () => {
    const engine = new EditxEngine({ renderer: undefined });
    const image = engine.block.create("image");
    engine.block.setImageSource(image, { type: "asset", sourceId: "stock", assetId: "42" });

    const json = engine.document.saveToString();
    expect(json).toContain(`"${IMAGE_SOURCE_ID}":"stock"`);
    expect(json).toContain(`"${IMAGE_ASSET_ID}":"42"`);
    expect(json).not.toContain("blob:");
  });

  it("guards generic pair writes and atomically replaces assets through generic URL APIs", () => {
    const engine = new EditxEngine({ renderer: undefined });
    const image = engine.block.create("image");
    engine.block.setImageSource(image, { type: "asset", sourceId: "source", assetId: "asset" });

    expect(() => engine.block.setString(image, IMAGE_SOURCE_ID, "other")).toThrow(TypeError);
    expect(() => engine.block.setProperty(image, IMAGE_ASSET_ID, "other")).toThrow(TypeError);
    engine.block.setProperty(image, IMAGE_SRC, "legacy.png");

    expect(engine.block.getImageSource(image)).toEqual({ type: "url", url: "legacy.png" });
    expect(engine.block.getString(image, IMAGE_SOURCE_ID)).toBe("");
    expect(engine.block.getString(image, IMAGE_ASSET_ID)).toBe("");
  });

  it("emits stateChanged once for actual typed and legacy source changes", () => {
    const engine = new EditxEngine({ renderer: undefined });
    const image = engine.block.create("image");
    const changed = vi.fn();
    engine.on("block:stateChanged", changed);

    engine.block.setImageSource(image, { type: "asset", sourceId: "source", assetId: "asset" });
    expect(changed).toHaveBeenCalledExactlyOnceWith([image]);
    changed.mockClear();
    engine.block.setImageSource(image, { type: "asset", sourceId: "source", assetId: "asset" });
    expect(changed).not.toHaveBeenCalled();

    engine.block.setPageImageSrc(image, "legacy.png");
    expect(changed).toHaveBeenCalledExactlyOnceWith([image]);
  });
});
