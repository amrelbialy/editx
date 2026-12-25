import { EditxEngine } from "@editx/engine";
import { describe, expect, it, vi } from "vitest";
import type { ImageEditorConfig } from "./config.types";
import { replaceEngineTypefaces, validateTypefaceConfig } from "./typeface-config";

const definition = {
  sourceId: "brand",
  id: "inter",
  family: "Inter",
  faces: [
    { id: "regular", weight: "400", style: "normal" },
    { id: "bold", weight: "700", style: "normal" },
  ],
} as const;
const regular = { sourceId: "brand", typefaceId: "inter", faceId: "regular" } as const;
const resolver = vi.fn(() => ({ fallbackFamily: "Arial" }));

function config(overrides?: Partial<ImageEditorConfig>): ImageEditorConfig {
  return {
    typefaceProvider: { definitions: [definition], resolver },
    text: { fontFaces: [regular], defaultFontFace: regular },
    ...overrides,
  };
}

describe("typeface configuration", () => {
  it("validates all definitions and references before installation", () => {
    expect(() =>
      validateTypefaceConfig({
        typefaceProvider: { definitions: [definition, definition], resolver },
        text: { fontFaces: [regular] },
      }),
    ).toThrow("Duplicate typeface definition");

    expect(() =>
      validateTypefaceConfig({
        ...config(),
        text: { fontFaces: [regular, { ...regular }] },
      }),
    ).toThrow("Duplicate font face reference");

    expect(() =>
      validateTypefaceConfig({
        ...config(),
        text: {
          fontFaces: [{ sourceId: "brand", typefaceId: "inter", faceId: "missing" }],
        },
      }),
    ).toThrow("Unknown text.fontFaces reference");

    expect(() =>
      validateTypefaceConfig({
        ...config(),
        text: {
          defaultFontFace: { sourceId: "brand", typefaceId: "inter", faceId: "missing" },
        },
      }),
    ).toThrow("Unknown text.defaultFontFace reference");

    expect(() =>
      validateTypefaceConfig({
        typefaceProvider: {
          definitions: [{ ...definition, faces: [definition.faces[0], definition.faces[0]] }],
          resolver,
        },
      }),
    ).toThrow("Duplicate typeface face");
  });

  it("replaces only provider-owned registrations without changing authored runs", () => {
    const engine = new EditxEngine();
    replaceEngineTypefaces(engine, validateTypefaceConfig(config()));
    const page = engine.block.create("page");
    const text = engine.block.addText(page, 0, 0, 100, 40, "Text");
    engine.block.setTextFontFace(text, 0, 4, regular);
    engine.clearHistory();

    replaceEngineTypefaces(engine, validateTypefaceConfig({}));

    expect(engine.typeface.get("brand", "inter")).toBeUndefined();
    expect(engine.block.getTextRuns(text)[0].style.fontFace).toEqual(regular);
    expect(engine.canUndo()).toBe(false);
  });
});
