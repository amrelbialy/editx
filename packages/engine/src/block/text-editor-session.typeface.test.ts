import { $getSelection, $isRangeSelection } from "lexical";
import { describe, expect, it, vi } from "vitest";
import { EditxEngine } from "../editx-engine";
import type { TextRun } from "./block.types";
import { $restoreSelectionFromOffsets, editorStateToRuns } from "./lexical-bridge";
import { TextEditorSession } from "./text-editor-session";

const definition = {
  sourceId: "catalog",
  id: "inter",
  family: "Inter",
  faces: [{ id: "regular", weight: "400", style: "normal" }],
} as const;
const reference = { sourceId: "catalog", typefaceId: "inter", faceId: "regular" } as const;

describe("TextEditorSession exact font metadata", () => {
  it("clears exact identity for active-session bold and italic toggles after D3 authorization", () => {
    const engine = new EditxEngine({ typefaces: [definition] });
    const page = engine.block.create("page");
    const text = engine.block.addText(page, 0, 0, 100, 40, "abc");
    engine.block.setTextFontFace(text, 0, 3, reference);
    const session = engine.block.beginTextEditing(text);

    engine.block.toggleBoldText(text, 0, 3);
    expect(engine.block.getTextRuns(text)[0].style.fontFace).toBeUndefined();
    expect(engine.block.getTextRuns(text)[0].style.fontWeight).toBe("bold");
    engine.block.setTextFontFace(text, 0, 3, reference);
    engine.block.toggleItalicText(text, 0, 3);
    expect(engine.block.getTextRuns(text)[0].style.fontFace).toBeUndefined();
    expect(engine.block.getTextRuns(text)[0].style.fontStyle).toBe("italic");

    engine.block.setTextFontFace(text, 0, 3, reference);
    const acceptedRuns = editorStateToRuns(session.editor.getEditorState());
    engine.block.setCapabilities(text, { styleEditable: false });
    expect(() => engine.block.toggleBoldText(text, 0, 3)).toThrow();
    expect(engine.block.getTextRuns(text)[0].style.fontFace).toEqual(reference);
    expect(editorStateToRuns(session.editor.getEditorState())).toEqual(acceptedRuns);
  });

  it("inherits an adjacent later run's exact identity when Enter creates a node", () => {
    const runs: TextRun[] = [
      { text: "a", style: { fontFamily: "Arial" } },
      { text: "b", style: { fontFamily: "Inter", fontFace: reference } },
    ];
    const session = new TextEditorSession(1, runs, vi.fn());

    session.editor.update(
      () => {
        $restoreSelectionFromOffsets(2, 2);
        const selection = $getSelection();
        if ($isRangeSelection(selection)) selection.insertParagraph();
      },
      { discrete: true },
    );
    session.editor.update(
      () => {
        const selection = $getSelection();
        if ($isRangeSelection(selection)) selection.insertText("x");
      },
      { discrete: true },
    );

    const inserted = editorStateToRuns(session.editor.getEditorState()).find((run) =>
      run.text.includes("x"),
    );
    expect(inserted?.style.fontFace).toEqual(reference);
    session.dispose();
  });
});
