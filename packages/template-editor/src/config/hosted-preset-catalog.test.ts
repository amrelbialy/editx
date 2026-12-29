import { describe, expect, it } from "vitest";
import { parseHostedPresetCatalog, resolvePresetCatalogUrl } from "./hosted-preset-catalog";

const MANIFEST_URL = "https://cdn.example.com/presets/2026.12.1/manifest.json";

const manifest = {
  schemaVersion: 1,
  version: "2026.12.1",
  text: {
    groups: [
      {
        id: "combinations",
        label: "Combinations",
        presets: [
          {
            id: "badge",
            label: "Badge",
            thumbnailUrl: "assets/badge.png",
            blocks: [{ text: "SALE", fontSizeScale: 2 }],
            composition: {
              elements: [
                {
                  kind: "shape",
                  layout: { x: 0.2, y: 0.2, width: 0.6, height: 0.2 },
                  shape: { kind: "rect", cornerRadius: 8 },
                  fill: { kind: "color", color: "#111827" },
                },
                { kind: "text", block: 0, layout: { x: 0.25, y: 0.25, width: 0.5, height: 0.1 } },
              ],
            },
          },
          // Composition references a missing block, so it is skipped.
          {
            id: "broken",
            label: "Broken",
            blocks: [{ text: "A" }],
            composition: {
              elements: [{ kind: "text", block: 3, layout: { x: 0, y: 0, width: 1, height: 1 } }],
            },
          },
        ],
      },
      { id: "empty", label: "Empty", presets: [{ id: "bad" }] },
    ],
  },
  shapes: {
    groups: [
      {
        id: "path",
        label: "Path",
        presets: [
          {
            id: "heart",
            label: "Heart",
            shape: { kind: "path", pathData: "M0 0L10 10Z", viewBox: { width: 10, height: 10 } },
            fill: { kind: "color", color: "#ef4444" },
          },
          {
            id: "script",
            label: "Script",
            shape: { kind: "path", pathData: "<script>", viewBox: { width: 10, height: 10 } },
            fill: { kind: "color", color: "#ef4444" },
          },
        ],
      },
    ],
  },
};

describe("parseHostedPresetCatalog", () => {
  it("keeps valid presets, skips invalid ones, and resolves thumbnails", () => {
    const catalog = parseHostedPresetCatalog(manifest, "2026.12.1", MANIFEST_URL);

    expect(catalog.text.map((group) => group.id)).toEqual(["combinations"]);
    expect(catalog.text[0]?.presets.map((preset) => preset.id)).toEqual(["badge"]);
    expect(catalog.text[0]?.presets[0]).toMatchObject({
      origin: "hosted",
      thumbnailUrl: "https://cdn.example.com/presets/2026.12.1/assets/badge.png",
    });
    expect(catalog.shapes[0]?.presets.map((preset) => preset.id)).toEqual(["heart"]);
  });

  it("rejects an unsupported schema or a mismatched version", () => {
    expect(() =>
      parseHostedPresetCatalog({ ...manifest, schemaVersion: 2 }, "2026.12.1", MANIFEST_URL),
    ).toThrow(/schema/);
    expect(() => parseHostedPresetCatalog(manifest, "2026.12.2", MANIFEST_URL)).toThrow(/version/);
  });
});

describe("resolvePresetCatalogUrl", () => {
  it("requires an HTTP(S) URL pinned to the exact version", () => {
    expect(resolvePresetCatalogUrl("2026.12.1", MANIFEST_URL, "https://app.test/").href).toBe(
      MANIFEST_URL,
    );
    expect(() =>
      resolvePresetCatalogUrl(
        "2026.12.1",
        "https://cdn.example.com/latest/manifest.json",
        "https://app.test/",
      ),
    ).toThrow(/pinned/);
    expect(() =>
      resolvePresetCatalogUrl(
        "2026.12.1",
        "file:///presets/2026.12.1/manifest.json",
        "https://app.test/",
      ),
    ).toThrow(/pinned/);
  });
});
