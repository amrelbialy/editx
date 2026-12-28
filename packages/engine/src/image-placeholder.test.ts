import { beforeEach, describe, expect, it, vi } from "vitest";
import { CROP_ENABLED, CROP_X, FILL_IMAGE_OFFSET_X } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({
  probeImageUrl: vi.fn(() => Promise.resolve({ width: 800, height: 600 })),
}));

const metadata = { name: "Placeholders", description: "", tags: [], preview: null } as const;

function setup(resolver = vi.fn(() => ({ url: "blob:ready" }))) {
  const engine = new EditxEngine({ imageAssetResolver: resolver });
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  return engine;
}

function definition(blockId: number, property = "imageSource" as const) {
  return {
    key: `photo-${blockId}`,
    blockId,
    property,
    required: true,
    acceptedMedia: { mimeTypes: ["image/*"], minPixelWidth: 400 },
    permissions: { replace: true, crop: false },
  };
}

beforeEach(() => {
  vi.mocked(probeImageUrl).mockReset();
  vi.mocked(probeImageUrl).mockResolvedValue({ width: 800, height: 600 });
});

describe("image placeholders", () => {
  it("creates immutable keyed metadata for image and public fill owners", () => {
    const engine = setup();
    const image = engine.block.create("image");
    const graphic = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(graphic, fill);
    const first = engine.template.createImagePlaceholder(definition(image));
    engine.template.createImagePlaceholder({
      ...definition(graphic, "fillImageSource"),
      key: "background",
    });

    expect(engine.template.getImagePlaceholder(first)).toMatchObject({ blockId: image });
    expect(engine.template.getImagePlaceholderByKey("background")).toMatchObject({
      blockId: graphic,
      property: "fillImageSource",
    });
    expect(() =>
      engine.template.updateImagePlaceholder(first, { key: "changed" } as never),
    ).toThrowError(expect.objectContaining({ code: "INVALID_PLACEHOLDER" }));
    expect(() => engine.template.createImagePlaceholder(definition(image))).toThrow();
    expect(() =>
      engine.block.setImageSource(image, { type: "url", url: "bypass.png" }),
    ).toThrowError(expect.objectContaining({ code: "REPLACEMENT_NOT_ALLOWED" }));
  });

  it("persists v9, migrates v8 empty, cleans up deletion, and omits duplicates", async () => {
    const engine = setup();
    await engine.scene.create();
    const image = engine.block.create("image");
    engine.block.appendChild(engine.getActivePage()!, image);
    engine.template.createImagePlaceholder(definition(image));
    const saved = JSON.parse(engine.document.saveToString());
    expect(saved).toMatchObject({
      schemaVersion: 9,
      imagePlaceholders: [{ key: `photo-${image}` }],
    });

    const migrated = new EditxEngine();
    await migrated.document.loadFromString(
      JSON.stringify({ ...saved, schemaVersion: 8, imagePlaceholders: undefined }),
    );
    expect(migrated.template.listImagePlaceholders()).toEqual([]);

    const copy = engine.block.duplicate(image);
    expect(engine.template.listImagePlaceholders()).toHaveLength(1);
    engine.block.destroy(image);
    expect(engine.template.listImagePlaceholders()).toEqual([]);
    engine.undo();
    expect(engine.template.listImagePlaceholders()).toHaveLength(1);
    expect(engine.block.isValid(copy)).toBe(true);
  });

  it("replaces sources without changing image or fill crop configuration and undoes atomically", async () => {
    const engine = setup();
    const image = engine.block.create("image");
    engine.block.setBool(image, CROP_ENABLED, true);
    engine.block.setFloat(image, CROP_X, 17);
    const graphic = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(graphic, fill);
    engine.block.setFloat(fill, FILL_IMAGE_OFFSET_X, 23);
    engine.template.createImagePlaceholder(definition(image));
    engine.template.createImagePlaceholder({
      ...definition(graphic, "fillImageSource"),
      key: "fill",
      permissions: { replace: true, crop: true },
    });
    engine.clearHistory();

    await engine.template.replaceImagePlaceholder(`photo-${image}`, {
      sourceId: "catalog",
      assetId: "one",
    });
    await engine.template.replaceImagePlaceholder("fill", {
      sourceId: "catalog",
      assetId: "two",
    });
    expect(engine.block.getFloat(image, CROP_X)).toBe(17);
    expect(engine.block.getFloat(fill, FILL_IMAGE_OFFSET_X)).toBe(23);
    engine.undo();
    expect(engine.block.getFillImageSource(graphic)).toEqual({ type: "none" });
  });

  it("fans out bound replacement, validates every affected placeholder, and reports null unfilled", async () => {
    const engine = setup();
    const variableId = engine.template.createVariable({
      type: "image",
      key: "shared",
      required: false,
      defaultValue: null,
    });
    const first = engine.block.create("image");
    const second = engine.block.create("image");
    engine.block.setImageSource(first, { type: "url", url: "fallback.png" });
    await engine.template.createImageBinding({
      variableId,
      blockId: first,
      property: "imageSource",
    });
    await engine.template.createImageBinding({
      variableId,
      blockId: second,
      property: "imageSource",
    });
    engine.template.createImagePlaceholder(definition(first));
    engine.template.createImagePlaceholder({
      ...definition(second),
      key: "strict",
      acceptedMedia: { mimeTypes: ["image/*"], minPixelWidth: 900 },
      permissions: { replace: false, crop: true },
    });
    expect(engine.template.getPreflightReport().unresolvedImagePlaceholders).toHaveLength(2);

    await expect(
      engine.template.replaceImagePlaceholder(`photo-${first}`, {
        sourceId: "catalog",
        assetId: "small",
      }),
    ).rejects.toMatchObject({ code: "MEDIA_TOO_SMALL", key: "strict" });
    expect(engine.template.getVariable(variableId).currentValue).toBeNull();
    vi.mocked(probeImageUrl).mockResolvedValue({ width: 1000, height: 600 });
    await engine.template.replaceImagePlaceholder(`photo-${first}`, {
      sourceId: "catalog",
      assetId: "large",
    });
    expect(engine.block.getImageSource(second)).toMatchObject({ assetId: "large" });
  });

  it("enforces replacement, crop, exact MIME metadata, and stale async state", async () => {
    let resolveAsset!: (value: { url: string }) => void;
    const engine = setup(
      vi.fn(
        () =>
          new Promise<{ url: string }>((resolve) => {
            resolveAsset = resolve;
          }),
      ),
    );
    const image = engine.block.create("image");
    const id = engine.template.createImagePlaceholder({
      ...definition(image),
      acceptedMedia: { mimeTypes: ["image/png"] },
    });
    expect(() => engine.block.setCropTranslationX(image, 2)).toThrowError(
      expect.objectContaining({ code: "CROP_NOT_ALLOWED" }),
    );
    const pending = engine.template.replaceImagePlaceholder(`photo-${image}`, {
      sourceId: "catalog",
      assetId: "one",
    });
    await vi.waitFor(() => expect(resolveAsset).toBeTypeOf("function"));
    resolveAsset({ url: "blob:ready" });
    await expect(pending).rejects.toMatchObject({ code: "MEDIA_METADATA_UNAVAILABLE" });
    engine.template.updateImagePlaceholder(id, {
      acceptedMedia: { mimeTypes: ["image/*"] },
    });
    resolveAsset = undefined as never;
    const stale = engine.template.replaceImagePlaceholder(`photo-${image}`, {
      sourceId: "catalog",
      assetId: "two",
    });
    await vi.waitFor(() => expect(resolveAsset).toBeTypeOf("function"));
    engine.template.updateImagePlaceholder(id, { required: false });
    resolveAsset({ url: "blob:ready" });
    await expect(stale).rejects.toMatchObject({ code: "STALE_STATE" });
    engine.template.updateImagePlaceholder(id, { permissions: { replace: false, crop: false } });
    await expect(
      engine.template.replaceImagePlaceholder(`photo-${image}`, null),
    ).rejects.toMatchObject({ code: "REPLACEMENT_NOT_ALLOWED" });
  });

  it("rejects placeholder replacement when the effective content capability denies it", async () => {
    const engine = setup();
    const image = engine.block.create("image");
    engine.template.createImagePlaceholder(definition(image));
    engine.block.setCapabilities(image, { contentReplaceable: false });
    engine.clearHistory();

    await expect(
      engine.template.replaceImagePlaceholder(`photo-${image}`, {
        sourceId: "catalog",
        assetId: "blocked",
      }),
    ).rejects.toMatchObject({ capability: "contentReplaceable" });
    expect(engine.canUndo()).toBe(false);
    expect(engine.template.getPreflightReport().unresolvedImagePlaceholders).toHaveLength(1);
  });
});
