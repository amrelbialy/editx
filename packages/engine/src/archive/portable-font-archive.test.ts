import { afterEach, describe, expect, it, vi } from "vitest";
import { EDITX_TEMPLATE_KIND } from "../document-types";
import { EditxEngine } from "../editx-engine";
import { readEditxArchive } from "./index";

function installFontApi() {
  class MockFontFace {
    constructor(
      readonly family: string,
      readonly source: string | ArrayBuffer,
    ) {}
    load(): Promise<MockFontFace> {
      return this.source instanceof ArrayBuffer && this.source.byteLength >= 8
        ? Promise.resolve(this)
        : Promise.reject(new Error("invalid font"));
    }
  }
  vi.stubGlobal("FontFace", MockFontFace);
  vi.stubGlobal("document", { fonts: {} });
}

afterEach(() => vi.unstubAllGlobals());

describe("portable font archives", () => {
  it("embeds exact fonts only with explicit allowed permission and reopens them offline", async () => {
    installFontApi();
    const definition = {
      sourceId: "fonts",
      id: "synthetic",
      family: "Synthetic",
      faces: [{ id: "regular", weight: "400", style: "normal" }],
    } as const;
    const reference = {
      sourceId: "fonts",
      typefaceId: "synthetic",
      faceId: "regular",
    } as const;
    const fontBytes = new Uint8Array([0, 1, 0, 0, 0, 0, 0, 0]);
    const source = new EditxEngine({
      typefaces: [definition],
      typefaceResolver: () => ({
        bytes: fontBytes,
        embeddingPermission: "allowed",
      }),
    });
    await source.scene.create();
    const text = source.block.addText(source.getActivePage()!, 0, 0, 100, 20, "font");
    source.block.setTextFontFace(text, 0, 4, reference);
    const portable = await source.document.saveToPortableArchive();
    const archive = readEditxArchive(portable.bytes);
    if (!("resources" in archive)) throw new Error("Expected v2");
    expect(archive.resources.fonts[0]).toMatchObject(reference);

    const target = new EditxEngine();
    await target.document.loadFromArchive(portable.bytes);
    const resolved = await target.typeface._resolveForArchive(reference);
    expect(resolved.bytes).toEqual(fontBytes);
    expect(resolved.embeddingPermission).toBe("allowed");

    source.typeface.setResolver(() => ({ bytes: fontBytes }));
    await expect(source.document.saveToPortableArchive()).rejects.toMatchObject({
      report: {
        resources: {
          missing: [{ reason: "embedding-permission-unknown" }],
        },
      },
    });
  });

  it("deduplicates exact font faces used by rich-text variable defaults and current values", async () => {
    installFontApi();
    const definition = {
      sourceId: "fonts",
      id: "synthetic",
      family: "Synthetic",
      faces: [{ id: "regular", weight: "400", style: "normal" }],
    } as const;
    const source = new EditxEngine({
      typefaces: [definition],
      typefaceResolver: () => ({
        bytes: new Uint8Array([0, 1, 0, 0, 0, 0, 0, 0]),
        embeddingPermission: "allowed",
      }),
    });
    source.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Fonts", description: "", tags: [], preview: null },
    });
    source.template.createVariable({
      type: "rich-text",
      key: "headline",
      required: false,
      defaultValue: [
        {
          text: "Font",
          style: {
            fontFace: { sourceId: "fonts", typefaceId: "synthetic", faceId: "regular" },
          },
        },
      ],
    });

    const result = await source.document.saveToPortableArchive();
    expect(result.report.resources.fonts).toHaveLength(1);
    expect(result.report.resources.fonts[0]).toMatchObject({
      sourceId: "fonts",
      typefaceId: "synthetic",
      faceId: "regular",
    });
    const archive = readEditxArchive(result.bytes);
    if (!("resources" in archive)) throw new Error("Expected v2");
    expect(archive.resources.fonts).toHaveLength(1);

    const target = new EditxEngine();
    await target.document.loadFromArchive(result.bytes);
    expect(target.template.listVariables()).toEqual(source.template.listVariables());
    const resolved = await target.typeface._resolveForArchive({
      sourceId: "fonts",
      typefaceId: "synthetic",
      faceId: "regular",
    });
    expect(resolved.bytes).toEqual(new Uint8Array([0, 1, 0, 0, 0, 0, 0, 0]));
  });
});
