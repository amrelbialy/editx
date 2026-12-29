import { describe, expect, it } from "vitest";
import { parsePresetCatalog, resolveCatalogUrl } from "./preset-catalog-schema";

const manifestUrl = "https://cdn.example.com/catalog/2026.12.0/manifest.json";

function document() {
  return {
    schemaVersion: 2,
    version: "2026.12.0",
    text: {
      groups: [
        {
          id: "text",
          label: "Text",
          presets: [
            {
              id: "body",
              label: "Body",
              blocks: [{ text: "Body" }],
              thumbnailUrl: "assets/text-body-a1.png",
            },
          ],
        },
      ],
    },
    shapes: {
      groups: [
        {
          id: "shapes",
          label: "Shapes",
          presets: [
            {
              id: "rect",
              label: "Rectangle",
              shape: { kind: "rect" },
              fill: { kind: "color", color: "#fff" },
            },
          ],
        },
      ],
    },
  };
}

describe("preset catalog schema", () => {
  it("validates the complete document and resolves relative thumbnails", () => {
    const parsed = parsePresetCatalog(document(), "2026.12.0", manifestUrl);
    expect(parsed.text.groups[0].presets[0].thumbnailUrl).toBe(
      "https://cdn.example.com/catalog/2026.12.0/assets/text-body-a1.png",
    );
  });

  it("rejects unsupported, mismatched, or partially malformed documents atomically", () => {
    expect(() =>
      parsePresetCatalog({ ...document(), schemaVersion: 3 }, "2026.12.0", manifestUrl),
    ).toThrow("Unsupported preset catalog schema");
    expect(() =>
      parsePresetCatalog({ ...document(), schemaVersion: 1 }, "2026.12.0", manifestUrl),
    ).toThrow("Unsupported preset catalog schema");
    expect(() => parsePresetCatalog(document(), "wrong", manifestUrl)).toThrow("version mismatch");
    const invalidText = document();
    Object.assign(invalidText.text.groups[0].presets[0].blocks[0], { x: 0.5 });
    expect(() => parsePresetCatalog(invalidText, "2026.12.0", manifestUrl)).toThrow("Invalid text");
    const invalidShape = document();
    invalidShape.shapes.groups[0].presets[0].shape.kind = "path";
    expect(() => parsePresetCatalog(invalidShape, "2026.12.0", manifestUrl)).toThrow("viewBox");
  });

  it("rejects rich-text recipes and ignores legacy fallback recipes on fragments", () => {
    const richRecipe = document();
    richRecipe.text.groups[0].presets[0].blocks[0].runOverrides = [
      { start: 0, end: 1, style: { fill: "#f00" } },
    ];
    expect(() => parsePresetCatalog(richRecipe, "2026.12.0", manifestUrl)).toThrow("Invalid text");

    const fragment = {
      id: "brand",
      label: "Brand",
      fragmentUrl: "fragments/brand.editx-fragment.json",
      fallback: { id: "brand", label: "Brand", blocks: [{ text: "Old fallback" }] },
    };
    const catalog = parsePresetCatalog(
      {
        ...document(),
        text: { groups: [{ id: "styles", label: "Styles", presets: [fragment] }] },
      },
      "2026.12.0",
      manifestUrl,
    );
    expect(catalog.text.groups[0].presets[0]).toEqual({
      id: "brand",
      label: "Brand",
      fragmentUrl: new URL(fragment.fragmentUrl, manifestUrl).href,
    });
  });

  it("resolves fragment links in v2 while keeping shape recipes", () => {
    const input = document();
    const fragment = {
      id: "brand",
      label: "Brand",
      fragmentUrl: "fragments/brand.editx-fragment.json",
    };
    const next = {
      ...input,
      schemaVersion: 2,
      text: { groups: [{ id: "styles", label: "Styles", presets: [fragment] }] },
    };
    const catalog = parsePresetCatalog(next, input.version, manifestUrl);
    expect(catalog.text.groups[0].presets[0]).toEqual({
      ...fragment,
      fragmentUrl: new URL(fragment.fragmentUrl, manifestUrl).href,
    });
    expect(catalog.shapes).toEqual(input.shapes);
    expect(() =>
      parsePresetCatalog({ ...next, schemaVersion: 1 }, input.version, manifestUrl),
    ).toThrow("Unsupported preset catalog schema");
  });

  it("requires a pinned version in the URL and rejects latest aliases", () => {
    expect(
      resolveCatalogUrl("2026.12.0", "/catalog/2026.12.0/manifest.json", manifestUrl).href,
    ).toBe(manifestUrl);
    expect(() =>
      resolveCatalogUrl("2026.12.0", "/catalog/2026.12.01/manifest.json", manifestUrl),
    ).toThrow("exact version");
    expect(() =>
      resolveCatalogUrl("2026.12.0", "/catalog/2026.12.0/latest.json", manifestUrl),
    ).toThrow("exact version");
  });
});
