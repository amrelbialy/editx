import { beforeEach, describe, expect, it, vi } from "vitest";
import { CROP_ENABLED, CROP_X, FILL_IMAGE_OFFSET_X } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({
  probeImageUrl: vi.fn(() => Promise.resolve()),
}));

const metadata = { name: "Images", description: "", tags: [], preview: null } as const;

function setup(resolver = vi.fn(() => ({ url: "blob:ready" }))) {
  const engine = new EditxEngine({ imageAssetResolver: resolver });
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const variableId = engine.template.createVariable({
    type: "image",
    key: "photo",
    required: false,
    defaultValue: null,
  });
  return { engine, variableId };
}

beforeEach(() => vi.mocked(probeImageUrl).mockClear());

describe("two-way image bindings", () => {
  it("changes direction undoably and replaces every target in one direct command", async () => {
    const { engine, variableId } = setup();
    const first = engine.block.create("image");
    const second = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(second, fill);
    const parent = engine.block.create("group");
    engine.block.appendChild(parent, first);
    engine.block.appendChild(parent, second);
    engine.block.setImageSource(first, { type: "url", url: "first.png" });
    engine.block.setFillImageSource(second, { type: "url", url: "second.png" });
    engine.block.setFloat(fill, FILL_IMAGE_OFFSET_X, 9);
    engine.block.setBool(first, CROP_ENABLED, true);
    engine.block.setFloat(first, CROP_X, 12);
    const bindingId = await engine.template.createImageBinding({
      variableId,
      blockId: first,
      property: "imageSource",
    });
    await engine.template.createImageBinding({
      variableId,
      blockId: second,
      property: "fillImageSource",
    });
    expect(engine.template.getImageBinding(bindingId).direction).toBe("one-way");
    engine.clearHistory();
    engine.template.setImageBindingDirection(bindingId, "two-way");
    engine.undo();
    expect(engine.template.getImageBinding(bindingId).direction).toBe("one-way");
    engine.redo();
    const copy = engine.block.duplicate(first);
    expect(engine.template.getImageBindingForTarget(copy, "imageSource")).toMatchObject({
      direction: "two-way",
    });
    engine.clearHistory();
    const events = vi.fn();
    engine.event.subscribeVariableChanges(events);

    await engine.template.replaceBoundImage(bindingId, {
      sourceId: "catalog",
      assetId: "new",
    });
    expect(engine.template.getVariable(variableId).currentValue).toEqual({
      sourceId: "catalog",
      assetId: "new",
    });
    expect(engine.block.getImageSource(first)).toMatchObject({ type: "asset", assetId: "new" });
    expect(engine.block.getFillImageSource(second)).toMatchObject({
      type: "asset",
      assetId: "new",
    });
    expect(engine.block.getBool(first, CROP_ENABLED)).toBe(false);
    expect(engine.block.getFloat(first, CROP_X)).toBe(0);
    expect(engine.block.getFloat(fill, FILL_IMAGE_OFFSET_X)).toBe(0);
    engine.undo();
    expect(engine.block.getImageSource(first)).toEqual({ type: "url", url: "first.png" });
    engine.redo();
    expect(events.mock.calls.map(([event]) => [event.origin, event.source])).toEqual([
      ["edit", "direct"],
      ["undo", "direct"],
      ["redo", "direct"],
    ]);
  });

  it("rejects one-way and non-stable values while equal writes are no-ops", async () => {
    const { engine, variableId } = setup();
    const image = engine.block.create("image");
    const bindingId = await engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
    });
    const events = vi.fn();
    engine.event.subscribeVariableChanges(events);
    await expect(
      engine.template.replaceBoundImage(bindingId, { sourceId: "x", assetId: "y" }),
    ).rejects.toMatchObject({ code: "BOUND_PROPERTY" });
    engine.template.setImageBindingDirection(bindingId, "two-way");
    await expect(
      engine.template.replaceBoundImage(bindingId, {
        sourceId: "x",
        assetId: "y",
        url: "data:image/png;base64,x",
      } as never),
    ).rejects.toThrow("stable image asset reference");
    engine.clearHistory();
    await engine.template.replaceBoundImage(bindingId, null);
    expect(engine.canUndo()).toBe(false);
    expect(events).not.toHaveBeenCalled();
  });

  it("restores each authored source on null and keeps source setters blocked", async () => {
    const { engine, variableId } = setup();
    const first = engine.block.create("image");
    const second = engine.block.create("image");
    engine.block.setImageSource(first, { type: "url", url: "first.png" });
    engine.block.setImageSource(second, { type: "url", url: "second.png" });
    const bindingId = await engine.template.createImageBinding({
      variableId,
      blockId: first,
      property: "imageSource",
      direction: "two-way",
    });
    await engine.template.createImageBinding({
      variableId,
      blockId: second,
      property: "imageSource",
    });
    await engine.template.replaceBoundImage(bindingId, { sourceId: "source", assetId: "asset" });
    expect(() =>
      engine.block.setImageSource(first, { type: "url", url: "direct.png" }),
    ).toThrowError(expect.objectContaining({ code: "BOUND_PROPERTY" }));
    await engine.template.replaceBoundImage(bindingId, null);
    expect(engine.block.getImageSource(first)).toEqual({ type: "url", url: "first.png" });
    expect(engine.block.getImageSource(second)).toEqual({ type: "url", url: "second.png" });
  });

  it("leaves everything unchanged on readiness failure or stale document state", async () => {
    const failing = setup(vi.fn(() => Promise.reject(new Error("offline"))));
    const image = failing.engine.block.create("image");
    const bindingId = await failing.engine.template.createImageBinding({
      variableId: failing.variableId,
      blockId: image,
      property: "imageSource",
      direction: "two-way",
    });
    const before = failing.engine.document.saveToString();
    await expect(
      failing.engine.template.replaceBoundImage(bindingId, { sourceId: "x", assetId: "y" }),
    ).rejects.toThrow("offline");
    expect(failing.engine.document.saveToString()).toBe(before);

    let release!: (value: { url: string }) => void;
    const pending = setup(
      vi.fn(() => new Promise<{ url: string }>((resolve) => (release = resolve))),
    );
    const target = pending.engine.block.create("image");
    const pendingBinding = await pending.engine.template.createImageBinding({
      variableId: pending.variableId,
      blockId: target,
      property: "imageSource",
      direction: "two-way",
    });
    pending.engine.clearHistory();
    const replacement = pending.engine.template.replaceBoundImage(pendingBinding, {
      sourceId: "x",
      assetId: "y",
    });
    await Promise.resolve();
    pending.engine.template.createVariable({
      type: "text",
      key: "changed",
      required: false,
      defaultValue: null,
    });
    release({ url: "blob:ready" });
    await expect(replacement).rejects.toMatchObject({ code: "INVALID_BINDING" });
    expect(pending.engine.block.getImageSource(target)).toEqual({ type: "none" });
  });

  it("revalidates target capabilities after readiness", async () => {
    let release!: (value: { url: string }) => void;
    const { engine, variableId } = setup(
      vi.fn(() => new Promise<{ url: string }>((resolve) => (release = resolve))),
    );
    const image = engine.block.create("image");
    const bindingId = await engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
      direction: "two-way",
    });
    engine.clearHistory();
    const replacement = engine.template.replaceBoundImage(bindingId, {
      sourceId: "source",
      assetId: "asset",
    });
    await Promise.resolve();
    engine.block.setCapabilities(image, { contentReplaceable: false });
    engine.clearHistory();
    release({ url: "blob:ready" });

    await expect(replacement).rejects.toThrow();
    expect(engine.template.getVariable(variableId).currentValue).toBeNull();
    expect(engine.block.getImageSource(image)).toEqual({ type: "none" });
    expect(engine.canUndo()).toBe(false);
  });
});
