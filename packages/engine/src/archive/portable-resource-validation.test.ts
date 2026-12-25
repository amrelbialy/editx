import { afterEach, describe, expect, it, vi } from "vitest";
import { EditxEngine } from "../editx-engine";

afterEach(() => vi.unstubAllGlobals());

describe("portable resource usability", () => {
  it("does not claim signature-only image bytes are self-contained", async () => {
    const engine = new EditxEngine({
      imageAssetResolver: () => ({
        bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
        mimeType: "image/png",
      }),
    });
    await engine.scene.create();
    const image = engine.block.create("image");
    engine.block.appendChild(engine.getActivePage()!, image);
    engine.block.setImageSource(image, {
      type: "asset",
      sourceId: "test",
      assetId: "truncated",
    });

    await expect(
      engine.document.saveToPortableArchive({ mode: "allow-partial" }),
    ).resolves.toMatchObject({
      report: {
        selfContained: false,
        resources: { missing: [{ resource: { type: "image" } }] },
      },
    });

    engine.block.setImageSource(image, {
      type: "url",
      url: "data:image/png;base64,iVBORw0KGgo=",
    });
    await expect(
      engine.document.saveToPortableArchive({ mode: "allow-partial" }),
    ).resolves.toMatchObject({
      report: {
        selfContained: false,
        resources: { missing: [{ reason: "invalid-inline-data" }] },
      },
    });
  });

  it("fails closed when exact font bytes cannot be loaded", async () => {
    class RejectingFontFace {
      load(): Promise<never> {
        return Promise.reject(new Error("truncated font"));
      }
    }
    vi.stubGlobal("FontFace", RejectingFontFace);
    vi.stubGlobal("document", { fonts: {} });
    const definition = {
      sourceId: "fonts",
      id: "broken",
      family: "Broken",
      faces: [{ id: "regular", weight: "400", style: "normal" }],
    } as const;
    const engine = new EditxEngine({
      typefaces: [definition],
      typefaceResolver: () => ({
        bytes: new Uint8Array([0, 1, 0, 0]),
        embeddingPermission: "allowed",
      }),
    });
    await engine.scene.create();
    const text = engine.block.addText(engine.getActivePage()!, 0, 0, 100, 20, "font");
    engine.block.setTextFontFace(text, 0, 4, {
      sourceId: "fonts",
      typefaceId: "broken",
      faceId: "regular",
    });

    await expect(
      engine.document.saveToPortableArchive({ mode: "allow-partial" }),
    ).resolves.toMatchObject({
      report: {
        selfContained: false,
        resources: { missing: [{ resource: { type: "font" } }] },
      },
    });
  });
});
