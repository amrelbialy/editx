import { beforeEach, describe, expect, it, vi } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({
  probeImageUrl: vi.fn(() => Promise.resolve()),
}));

async function setup(authoredAsset = false) {
  const engine = new EditxEngine({
    imageAssetResolver: ({ assetId }) => ({ url: `blob:${assetId}` }),
  });
  await engine.scene.create();
  engine.document.setProperties({
    kind: EDITX_TEMPLATE_KIND,
    metadata: { name: "Atomic", description: "", tags: [], preview: null },
  });
  const variableId = engine.template.createVariable({
    type: "image",
    key: "photo",
    required: false,
    defaultValue: null,
  });
  const image = engine.block.create("image");
  engine.block.setImageSource(
    image,
    authoredAsset
      ? { type: "asset", sourceId: "catalog", assetId: "fallback" }
      : { type: "url", url: "fallback.png" },
  );
  await engine.template.createImageBinding({
    variableId,
    blockId: image,
    property: "imageSource",
  });
  engine.clearHistory();
  return { engine, variableId, image };
}

beforeEach(() => {
  vi.mocked(probeImageUrl).mockReset().mockResolvedValue();
});

describe("applyData image atomicity", () => {
  it("restores an authored asset fallback without probing it", async () => {
    const { engine, variableId, image } = await setup(true);
    await engine.template.setImageVariableValue(variableId, {
      sourceId: "catalog",
      assetId: "live",
    });
    vi.mocked(probeImageUrl).mockClear().mockRejectedValue(new Error("fallback unavailable"));

    await expect(engine.template.applyData({ photo: null })).resolves.toMatchObject({
      success: true,
    });
    expect(probeImageUrl).not.toHaveBeenCalled();
    expect(engine.block.getImageSource(image)).toEqual({
      type: "asset",
      sourceId: "catalog",
      assetId: "fallback",
    });
  });

  it("returns readiness failures without variable, target, or history mutation", async () => {
    const { engine, variableId, image } = await setup();
    vi.mocked(probeImageUrl).mockRejectedValue(new Error("decode failed"));
    const result = await engine.template.applyData({
      photo: { sourceId: "catalog", assetId: "bad" },
    });
    expect(result).toMatchObject({
      applied: false,
      errors: [{ key: "photo", code: "IMAGE_NOT_READY" }],
    });
    expect(engine.template.getVariable(variableId).currentValue).toBeNull();
    expect(engine.block.getImageSource(image)).toEqual({ type: "url", url: "fallback.png" });
    expect(engine.canUndo()).toBe(false);
  });

  it("revalidates template state and bound targets after asynchronous probing", async () => {
    const { engine, variableId, image } = await setup();
    let release!: () => void;
    vi.mocked(probeImageUrl).mockImplementation(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    const applying = engine.template.applyData({
      photo: { sourceId: "catalog", assetId: "pending" },
    });
    await vi.waitFor(() => expect(release).toBeTypeOf("function"));
    engine.block.setName(image, "changed while awaiting");
    release();
    await expect(applying).resolves.toMatchObject({
      applied: false,
      errors: [{ code: "STALE_STATE" }],
    });
    expect(engine.template.getVariable(variableId).currentValue).toBeNull();
    expect(engine.block.getImageSource(image)).toEqual({ type: "url", url: "fallback.png" });
  });
});
