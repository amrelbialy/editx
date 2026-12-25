import { afterEach, describe, expect, it, vi } from "vitest";
import type { BlockData, TextRun } from "./block/block.types";
import { TEXT_RUNS } from "./block/property-keys";
import type { RasterExportSnapshot } from "./raster-export-snapshot";
import { pinRasterTypefaces } from "./raster-export-typefaces";
import type { FontFaceLease, FontFaceReference } from "./typeface";

function snapshot(runs: TextRun[]): RasterExportSnapshot {
  const block: BlockData = {
    id: 1,
    type: "text",
    kind: "text",
    name: "",
    parentId: null,
    children: [],
    effectIds: [],
    shapeId: null,
    fillId: null,
    properties: { [TEXT_RUNS]: runs },
  };
  return { rootIds: [1], blocks: new Map([[1, block]]) };
}

function reference(faceId: string): FontFaceReference {
  return { sourceId: "catalog", typefaceId: "inter", faceId };
}

describe("pinRasterTypefaces", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("waits for late exact successes and releases every lease when any face rejects", async () => {
    const release = vi.fn();
    let finish!: (lease: FontFaceLease) => void;
    const acquire = vi.fn((face: FontFaceReference) => {
      if (face.faceId === "broken") return Promise.reject(new Error("missing"));
      return new Promise<FontFaceLease>((resolve) => {
        finish = resolve;
      });
    });
    const pending = pinRasterTypefaces(
      snapshot([
        { text: "a", style: { fontFace: reference("broken") } },
        { text: "b", style: { fontFace: reference("late") } },
      ]),
      acquire,
    );
    await Promise.resolve();

    finish({ family: "__late", fallback: false, release });

    await expect(pending).rejects.toThrow("missing");
    expect(release).toHaveBeenCalledOnce();
  });

  it("aggregates actual legacy glyphs by family, weight, and style", async () => {
    const load = vi.fn().mockResolvedValue([]);
    const check = vi.fn(() => true);
    vi.stubGlobal("document", { fonts: { load, check } });

    const pinned = await pinRasterTypefaces(
      snapshot([
        { text: "A", style: { fontFamily: "Inter", fontWeight: "400" } },
        { text: "B", style: { fontFamily: "Inter", fontWeight: "400" } },
        {
          text: "C",
          style: { fontFamily: "Inter", fontWeight: "700", fontStyle: "italic" },
        },
      ]),
      vi.fn(),
    );

    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledWith('normal 400 16px "Inter"', "AB");
    expect(load).toHaveBeenCalledWith('italic 700 16px "Inter"', "C");
    pinned.release();
  });
});
