import { EditxEngine } from "@editx/engine";
import { describe, expect, it } from "vitest";
import { applyTextFontToggle } from "./apply-text-font-toggle";

const definition = {
  sourceId: "brand",
  id: "inter",
  family: "Inter",
  faces: [
    { id: "regular", weight: "400", style: "normal" },
    { id: "bold", weight: "700", style: "normal" },
    { id: "bold-italic", weight: "700", style: "italic" },
  ],
} as const;
const regular = { sourceId: "brand", typefaceId: "inter", faceId: "regular" } as const;
const bold = { sourceId: "brand", typefaceId: "inter", faceId: "bold" } as const;
const boldItalic = {
  sourceId: "brand",
  typefaceId: "inter",
  faceId: "bold-italic",
} as const;

function setup(editing: boolean) {
  const engine = new EditxEngine({ typefaces: [definition] });
  const page = engine.block.create("page");
  const text = engine.block.addText(page, 0, 0, 100, 40, "Text");
  engine.block.setTextFontFace(text, 0, 4, regular);
  if (editing) engine.block.beginTextEditing(text);
  engine.clearHistory();
  return { engine, text };
}

describe.each([false, true])("configured exact face toggles (editing=%s)", (editing) => {
  it("matches bold and italic by exact configured identity", () => {
    const { engine, text } = setup(editing);
    const config = { definitions: [definition], fontFaces: [regular, bold, boldItalic] };

    applyTextFontToggle(engine, text, 0, 4, "fontWeight", config);
    expect(engine.block.getTextRuns(text)[0].style).toMatchObject({
      fontFace: bold,
      fontWeight: "700",
      fontStyle: "normal",
    });

    applyTextFontToggle(engine, text, 0, 4, "fontStyle", config);
    expect(engine.block.getTextRuns(text)[0].style.fontFace).toEqual(boldItalic);
  });

  it("falls back to browser-managed styling when no unique match is configured", () => {
    const { engine, text } = setup(editing);
    applyTextFontToggle(engine, text, 0, 4, "fontWeight", {
      definitions: [definition],
      fontFaces: [regular],
    });

    const style = engine.block.getTextRuns(text)[0].style;
    expect(style.fontFace).toBeUndefined();
    expect(style.fontWeight).toBe("bold");
  });

  it("does not choose arbitrarily between equivalent configured matches", () => {
    const { engine, text } = setup(editing);
    const ambiguousDefinition = {
      ...definition,
      faces: [...definition.faces, { id: "bold-alt", weight: "700", style: "normal" }],
    };
    applyTextFontToggle(engine, text, 0, 4, "fontWeight", {
      definitions: [ambiguousDefinition],
      fontFaces: [regular, bold, { sourceId: "brand", typefaceId: "inter", faceId: "bold-alt" }],
    });

    expect(engine.block.getTextRuns(text)[0].style.fontFace).toBeUndefined();
  });
});
