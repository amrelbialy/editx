import { afterEach, describe, expect, it, vi } from "vitest";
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
});
