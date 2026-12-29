import { describe, expect, it } from "vitest";
import { parsePresetCatalog, resolveCatalogUrl } from "./preset-catalog-schema";

const manifestUrl = "https://cdn.example.com/catalog/2026.12.0/manifest.json";

function document() {
  return {
    schemaVersion: 1,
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
      parsePresetCatalog({ ...document(), schemaVersion: 2 }, "2026.12.0", manifestUrl),
    ).toThrow("Unsupported preset catalog schema");
    expect(() => parsePresetCatalog(document(), "wrong", manifestUrl)).toThrow("version mismatch");
    const invalidText = document();
    Object.assign(invalidText.text.groups[0].presets[0].blocks[0], { x: 0.5 });
    expect(() => parsePresetCatalog(invalidText, "2026.12.0", manifestUrl)).toThrow("Invalid text");
    const invalidShape = document();
    invalidShape.shapes.groups[0].presets[0].shape.kind = "path";
    expect(() => parsePresetCatalog(invalidShape, "2026.12.0", manifestUrl)).toThrow("viewBox");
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
