import { beforeEach, describe, expect, it, vi } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({
  probeImageUrl: vi.fn(() => Promise.resolve({ width: 800, height: 600 })),
}));

const metadata = { name: "Shared fills", description: "", tags: [], preview: null } as const;

function sharedFill() {
  const engine = new EditxEngine({
    imageAssetResolver: () => ({ url: "blob:ready" }),
  });
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const first = engine.block.create("graphic");
  const second = engine.block.create("graphic");
  const fill = engine.block.createFill("image");
  engine.block.setFill(first, fill);
  engine.block.setFill(second, fill);
  return { engine, first, second, fill };
}

function placeholder(blockId: number) {
  return {
    key: "shared-photo",
    blockId,
    property: "fillImageSource" as const,
    required: true,
    acceptedMedia: { mimeTypes: ["image/*"] },
    permissions: { replace: true, crop: false },
  };
}

beforeEach(() => {
  vi.mocked(probeImageUrl).mockResolvedValue({ width: 800, height: 600 });
});

describe("image placeholder physical targets", () => {
  it("uses a binding from another shared-fill owner for preflight and replacement fan-out", async () => {
    const { engine, first, second } = sharedFill();
    engine.block.setFillImageSource(first, { type: "url", url: "fallback.png" });
    const variableId = engine.template.createVariable({
      type: "image",
      key: "photo",
      required: false,
      defaultValue: null,
    });
    await engine.template.createImageBinding({
      variableId,
      blockId: second,
      property: "fillImageSource",
    });
    engine.template.createImagePlaceholder(placeholder(first));

    expect(engine.template.getPreflightReport().unresolvedImagePlaceholders).toHaveLength(1);
    await engine.template.replaceImagePlaceholder("shared-photo", {
      sourceId: "catalog",
      assetId: "replacement",
    });

    expect(engine.template.getVariable(variableId).currentValue).toEqual({
      sourceId: "catalog",
      assetId: "replacement",
    });
    expect(engine.block.getFillImageSource(second)).toMatchObject({
      type: "asset",
      assetId: "replacement",
    });
    expect(engine.template.getPreflightReport().unresolvedImagePlaceholders).toEqual([]);
  });

  it("blocks crop changes through an alternate shared-fill owner", () => {
    const { engine, first, second } = sharedFill();
    engine.template.createImagePlaceholder(placeholder(first));

    expect(() => engine.block.updateFillImage(second, { offsetX: 12 })).toThrowError(
      expect.objectContaining({ code: "CROP_NOT_ALLOWED", key: "shared-photo" }),
    );
  });

  it("prevents another owner subtree from destroying the placeholder physical target", () => {
    const { engine, first, second, fill } = sharedFill();
    engine.template.createImagePlaceholder(placeholder(second));

    expect(() => engine.block.destroy(first)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
    expect(engine.block.getFill(second)).toBe(fill);
    expect(engine.template.getImagePlaceholderByKey("shared-photo")).toMatchObject({
      blockId: second,
    });
  });
});
