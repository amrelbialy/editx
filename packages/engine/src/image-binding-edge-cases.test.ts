import { beforeEach, describe, expect, it, vi } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({
  probeImageUrl: vi.fn(() => Promise.resolve()),
}));

const metadata = { name: "Images", description: "", tags: [], preview: null } as const;
const desired = { sourceId: "catalog", assetId: "sku" } as const;

function template(resolver?: () => Promise<{ url: string }>) {
  const engine = new EditxEngine({ imageAssetResolver: resolver });
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  return engine;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((accept) => {
    resolve = accept;
  });
  return { promise, resolve };
}

beforeEach(() => {
  vi.mocked(probeImageUrl).mockClear();
});

describe("image binding readiness edge cases", () => {
  it.each([
    "replace",
    "remove",
  ] as const)("rejects creation if its physical fill target is %s during readiness", async (action) => {
    const resolution = deferred<{ url: string }>();
    const resolver = vi.fn(() => resolution.promise);
    const engine = template(resolver);
    const variableId = engine.template.createVariable({
      type: "image",
      key: "product",
      required: false,
      defaultValue: desired,
    });
    const graphic = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(graphic, fill);
    engine.block.setFillImageSource(graphic, { type: "url", url: "authored.png" });

    const pending = engine.template.createImageBinding({
      variableId,
      blockId: graphic,
      property: "fillImageSource",
    });
    await vi.waitFor(() => expect(resolver).toHaveBeenCalledOnce());
    if (action === "replace") engine.block.changeFillKind(graphic, "color");
    else engine.block.destroy(fill);
    resolution.resolve({ url: "blob:ready" });

    await expect(pending).rejects.toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
    expect(engine.template.listImageBindings()).toEqual([]);
  });

  it("rejects creation if the captured authored source changes during readiness", async () => {
    const resolution = deferred<{ url: string }>();
    const resolver = vi.fn(() => resolution.promise);
    const engine = template(resolver);
    const variableId = engine.template.createVariable({
      type: "image",
      key: "product",
      required: false,
      defaultValue: desired,
    });
    const image = engine.block.create("image");
    engine.block.setImageSource(image, { type: "url", url: "authored.png" });
    const pending = engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
    });
    await vi.waitFor(() => expect(resolver).toHaveBeenCalledOnce());
    engine.block.setImageSource(image, { type: "url", url: "changed.png" });
    resolution.resolve({ url: "blob:ready" });

    await expect(pending).rejects.toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
    expect(engine.template.listImageBindings()).toEqual([]);
    expect(engine.block.getImageSource(image)).toEqual({
      type: "url",
      url: "changed.png",
    });
  });

  it("does not probe unbound writes or bound writes whose target source is unchanged", async () => {
    const engine = template();
    const variableId = engine.template.createVariable({
      type: "image",
      key: "product",
      required: false,
      defaultValue: null,
    });
    await engine.template.setImageVariableValue(variableId, desired);
    expect(engine.template.getVariable(variableId).currentValue).toEqual(desired);
    expect(probeImageUrl).not.toHaveBeenCalled();

    const image = engine.block.create("image");
    engine.block.setImageSource(image, { type: "asset", ...desired });
    await engine.template.createImageBinding({
      variableId,
      blockId: image,
      property: "imageSource",
    });
    engine.template.setVariableValue(variableId, null);
    vi.mocked(probeImageUrl).mockClear();
    await engine.template.setImageVariableValue(variableId, desired);

    expect(engine.template.getVariable(variableId).currentValue).toEqual(desired);
    expect(engine.block.getImageSource(image)).toEqual({ type: "asset", ...desired });
    expect(probeImageUrl).not.toHaveBeenCalled();
  });

  it("rejects image binding IDs duplicated across binding collections on load", async () => {
    const engine = template();
    const textVariable = engine.template.createVariable({
      type: "text",
      key: "headline",
      required: false,
      defaultValue: "Hello",
    });
    const text = engine.block.create("text");
    const textBinding = engine.template.createBinding({
      variableId: textVariable,
      blockId: text,
      property: "text",
    });
    const imageVariable = engine.template.createVariable({
      type: "image",
      key: "product",
      required: false,
      defaultValue: null,
    });
    const image = engine.block.create("image");
    await engine.template.createImageBinding({
      variableId: imageVariable,
      blockId: image,
      property: "imageSource",
    });
    const payload = JSON.parse(engine.document.saveToString());
    payload.imageBindings[0].id = textBinding;

    await expect(
      new EditxEngine().document.loadFromString(JSON.stringify(payload)),
    ).rejects.toThrow(
      expect.objectContaining({
        issues: expect.arrayContaining([
          expect.objectContaining({ path: ["imageBindings", 0, "id"] }),
        ]),
      }),
    );
  });
});
