import { EDITX_TEMPLATE_KIND, EditxEngine } from "@editx/engine";
import { expect, it } from "vitest";
import { canCropLayer } from "./can-crop-layer";

it("allows cropping regular document images and honors template placeholder permissions", async () => {
  const engine = new EditxEngine();
  try {
    await engine.scene.create({ width: 100, height: 100 });
    const page = engine.scene.getCurrentPage();
    if (page === null) throw new Error("Expected an active page.");
    const image = engine.block.addImage(
      page,
      "https://example.com/image.png",
      0,
      0,
      50,
      50,
      50,
      50,
    );
    expect(canCropLayer(engine, image)).toBe(true);

    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Photo template", description: "", tags: [], preview: null },
    });
    engine.template.createImagePlaceholder({
      key: "photo",
      blockId: image,
      property: "imageSource",
      required: false,
      acceptedMedia: { mimeTypes: ["image/*"] },
      permissions: { replace: true, crop: false },
    });
    expect(canCropLayer(engine, image)).toBe(false);
  } finally {
    engine.dispose();
  }
});
