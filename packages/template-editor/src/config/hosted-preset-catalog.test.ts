import { describe, expect, it } from "vitest";
import { parseHostedPresetCatalog, resolvePresetCatalogUrl } from "./hosted-preset-catalog";

const MANIFEST_URL = "https://cdn.example.com/presets/2026.12.1/manifest.json";

const manifest = {
  schemaVersion: 2,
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
            fragmentUrl: "fragments/badge.editx-fragment.json",
            fallback: { id: "badge", label: "Badge", blocks: [{ text: "Badge" }] },
          },
          {
            id: "legacy",
            label: "Rich recipe",
            blocks: [{ text: "Not loaded", runOverrides: [] }],
          },
          {
            id: "title",
            label: "Title",
            blocks: [
              {
                text: "Title",
                x: 0.2,
                y: 0.4,
                width: 0.6,
                height: 0.16,
                fontSizeScale: 3.75,
                fontWeight: "bold",
              },
            ],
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
    expect(catalog.text[0]?.presets.map((preset) => preset.id)).toEqual(["badge", "title"]);
    expect(catalog.text[0]?.presets[0]).toMatchObject({
      origin: "hosted",
      thumbnailUrl: "https://cdn.example.com/presets/2026.12.1/assets/badge.png",
      fragmentUrl: "https://cdn.example.com/presets/2026.12.1/fragments/badge.editx-fragment.json",
    });
    expect(catalog.text[0]?.presets[0]).not.toHaveProperty("fallback");
    expect(catalog.text[0]?.presets[1]).toMatchObject({
      origin: "hosted",
      id: "title",
      blocks: [{ text: "Title", fontSizeScale: 3.75, fontWeight: "bold" }],
    });
    expect(catalog.shapes[0]?.presets.map((preset) => preset.id)).toEqual(["heart"]);
  });

  it("rejects an unsupported schema or a mismatched version", () => {
    expect(() =>
      parseHostedPresetCatalog({ ...manifest, schemaVersion: 3 }, "2026.12.1", MANIFEST_URL),
    ).toThrow(/schema/);
    expect(() =>
      parseHostedPresetCatalog({ ...manifest, schemaVersion: 1 }, "2026.12.1", MANIFEST_URL),
    ).toThrow(/schema/);
    expect(() => parseHostedPresetCatalog(manifest, "2026.12.2", MANIFEST_URL)).toThrow(/version/);
  });

  it("resolves v2 fragment links and skips invalid fragment URLs", () => {
    const next = {
      ...manifest,
      schemaVersion: 2,
      text: {
        groups: [
          {
            id: "styles",
            label: "Styles",
            presets: [
              { id: "brand", label: "Brand", fragmentUrl: "fragments/brand.editx-fragment.json" },
              { id: "bad", label: "Bad", fragmentUrl: "file:///brand.json" },
            ],
          },
        ],
      },
    };
    const catalog = parseHostedPresetCatalog(next, "2026.12.1", MANIFEST_URL);
    expect(catalog.text[0].presets).toMatchObject([
      {
        id: "brand",
        fragmentUrl: new URL("fragments/brand.editx-fragment.json", MANIFEST_URL).href,
      },
    ]);
    expect(catalog.shapes[0].presets[0]).toMatchObject({ id: "heart" });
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
