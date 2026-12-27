import { beforeEach, describe, expect, it, vi } from "vitest";
import { CROP_ENABLED, CROP_X, POSITION_X } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({
  probeImageUrl: vi.fn(() => Promise.resolve()),
}));

const metadata = { name: "Images", description: "", tags: [], preview: null } as const;

function template(resolver = vi.fn(() => ({ url: "blob:ready" }))) {
  const engine = new EditxEngine({ imageAssetResolver: resolver });
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const variableId = engine.template.createVariable({
    type: "image",
    key: "product",
    required: true,
    defaultValue: null,
  });
  return { engine, variableId };
}

beforeEach(() => {
  vi.mocked(probeImageUrl).mockClear();
});

describe("template image bindings", () => {
  it("binds public image and graphic owner targets and restores authored null fallbacks", async () => {
    const { engine, variableId } = template();
    const image = engine.block.create("image");
    engine.block.setImageSource(image, { type: "url", url: "authored-image.png" });
    engine.block.setBool(image, CROP_ENABLED, true);
    engine.block.setFloat(image, CROP_X, 12);
    engine.block.setFloat(image, POSITION_X, 44);
    const graphic = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(graphic, fill);
    engine.block.setFillImageSource(graphic, { type: "url", url: "authored-fill.png" });

    const imageBinding = await engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
    });
    const fillBinding = await engine.template.createImageBinding({
      variableId,
      blockId: graphic,
      property: "fillImageSource",
    });

    expect(engine.template.getImageBinding(imageBinding).authoredSource).toEqual({
      type: "url",
      url: "authored-image.png",
    });
    expect(engine.template.getImageBindingForTarget(graphic, "fillImageSource")?.id).toBe(
      fillBinding,
    );
    expect(engine.template.listUnresolvedRequiredVariables()[0].locations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "image-binding", blockId: image }),
        expect.objectContaining({ kind: "image-binding", blockId: graphic }),
      ]),
    );

    await engine.template.setImageVariableValue(variableId, {
      sourceId: "catalog",
      assetId: "sku",
    });
    expect(engine.block.getImageSource(image)).toMatchObject({ type: "asset", assetId: "sku" });
    expect(engine.block.getFillImageSource(graphic)).toMatchObject({
      type: "asset",
      assetId: "sku",
    });
    expect(engine.block.getBool(image, CROP_ENABLED)).toBe(false);
    expect(engine.block.getFloat(image, CROP_X)).toBe(0);
    expect(engine.block.getFloat(image, POSITION_X)).toBe(44);
    engine.template.setVariableValue(variableId, null);
    expect(engine.block.getImageSource(image)).toEqual({
      type: "url",
      url: "authored-image.png",
    });
    expect(engine.block.getFillImageSource(graphic)).toEqual({
      type: "url",
      url: "authored-fill.png",
    });
  });

  it("resolves before one command and leaves state, history, and targets untouched on failure", async () => {
    const resolver = vi.fn(() => Promise.reject(new Error("offline")));
    const { engine, variableId } = template(resolver);
    const image = engine.block.create("image");
    engine.block.setImageSource(image, { type: "url", url: "keep.png" });
    await engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
    });
    engine.clearHistory();
    const before = engine.document.saveToString();

    await expect(
      engine.template.setImageVariableValue(variableId, {
        sourceId: "catalog",
        assetId: "missing",
      }),
    ).rejects.toThrow();
    expect(engine.document.saveToString()).toBe(before);
    expect(engine.block.getImageSource(image)).toEqual({ type: "url", url: "keep.png" });
    expect(engine.canUndo()).toBe(false);
  });

  it("requires the async setter and rejects direct source or fill replacement", async () => {
    const { engine, variableId } = template();
    const graphic = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(graphic, fill);
    engine.block.setFillImageSource(graphic, { type: "url", url: "keep.png" });
    await engine.template.createImageBinding({
      variableId,
      blockId: graphic,
      property: "fillImageSource",
    });
    const value = { sourceId: "catalog", assetId: "sku" };
    expect(() => engine.template.setVariableValue(variableId, value)).toThrowError(
      expect.objectContaining({ code: "IMAGE_READINESS_REQUIRED" }),
    );
    expect(() =>
      engine.block.setFillImageSource(graphic, { type: "url", url: "other.png" }),
    ).toThrowError(expect.objectContaining({ code: "BOUND_PROPERTY" }));
    expect(() => engine.block.changeFillKind(graphic, "color")).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
  });

  it("persists v6 structurally, inventories fallbacks, and cascades variable removal", async () => {
    const { engine, variableId } = template();
    await engine.scene.create();
    const image = engine.block.create("image");
    engine.block.appendChild(engine.getActivePage()!, image);
    engine.block.setImageSource(image, {
      type: "asset",
      sourceId: "authored",
      assetId: "fallback",
    });
    await engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
    });
    const json = engine.document.saveToString();
    expect(JSON.parse(json)).toMatchObject({
      schemaVersion: 6,
      imageBindings: [
        {
          blockId: image,
          property: "imageSource",
          authoredSource: { type: "asset", sourceId: "authored", assetId: "fallback" },
        },
      ],
    });
    const report = await engine.imageAsset.getDependencyReport({ type: "document" });
    expect(report.dependencies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "asset",
          reference: { sourceId: "authored", assetId: "fallback" },
          usages: expect.arrayContaining([{ property: "imageBindings/0/authoredSource" }]),
        }),
      ]),
    );

    const loaded = new EditxEngine();
    await expect(loaded.document.loadFromString(json)).resolves.toBeUndefined();
    expect(loaded.template.listImageBindings()).toHaveLength(1);
    loaded.template.removeVariable(variableId);
    expect(loaded.template.listImageBindings()).toEqual([]);
  });
});
