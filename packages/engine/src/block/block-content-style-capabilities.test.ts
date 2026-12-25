import { describe, expect, it, vi } from "vitest";
import { DestroyBlockCommand, SetFillCommand, SetPropertyCommand } from "../controller/commands";
import { EditxEngine } from "../editx-engine";
import type { BlockCapabilities } from "./block-capabilities";
import { BlockCapabilityError } from "./block-capabilities";
import { editorStateToRuns } from "./lexical-bridge";
import { CROP_X, FILL_IMAGE_SRC, FILL_SOLID_COLOR, TEXT_RUNS } from "./property-keys";

const legacyCapabilities: BlockCapabilities = {
  selectable: true,
  movable: true,
  resizable: true,
  rotatable: true,
  deletable: true,
  duplicatable: true,
};

function imageGraphic() {
  const engine = new EditxEngine();
  const graphic = engine.block.create("graphic");
  const fill = engine.block.createFill("image");
  engine.block.setFill(graphic, fill);
  engine.block.setFillImage(graphic, { src: "before.png", mode: "crop" });
  engine.clearHistory();
  return { engine, graphic, fill };
}

describe("content and style capabilities", () => {
  it("keeps six-field literals compatible and resolves legacy defaults", () => {
    const engine = new EditxEngine();
    const id = engine.block.create("text");
    expect(legacyCapabilities.styleEditable).toBeUndefined();
    expect(engine.block.getCapabilities(id)).toEqual({
      ...legacyCapabilities,
      textEditable: true,
      contentReplaceable: true,
      styleEditable: true,
    });
  });

  it("allows plain text edits through a style lock and formatting through a text lock", () => {
    const engine = new EditxEngine();
    const text = engine.block.create("text");
    engine.block.setProperty(text, TEXT_RUNS, [
      { text: "Hello", style: { fill: "#f00", fontWeight: "bold" } },
    ]);

    engine.block.setCapabilities(text, { styleEditable: false });
    engine.block.insertTextAt(text, 5, "!");
    expect(engine.block.getTextContent(text)).toBe("Hello!");
    expect(() => engine.block.setTextColor(text, 0, 1, "#0f0")).toThrow(BlockCapabilityError);

    engine.block.setCapabilities(text, { styleEditable: true, textEditable: false });
    engine.block.setTextColor(text, 0, 1, "#0f0");
    expect(() => engine.block.insertTextAt(text, 0, "No")).toThrow(BlockCapabilityError);
  });

  it("treats generic rich-text writes conservatively and leaves state, history, and events alone", () => {
    const engine = new EditxEngine();
    const text = engine.block.create("text");
    const runs = [{ text: "Hello", style: { fill: "#f00" } }];
    engine.block.setProperty(text, TEXT_RUNS, runs);
    engine.block.setCapabilities(text, { textEditable: false });
    engine.clearHistory();
    const changed = vi.fn();
    engine.block.onStateChanged([text], changed);

    expect(() =>
      engine.exec(
        new SetPropertyCommand(engine._getBlockStore(), text, TEXT_RUNS, [
          { text: "Hello", style: { fill: "#0f0" } },
        ]),
      ),
    ).toThrowError(expect.objectContaining({ capability: "textEditable" }));
    expect(engine.block.getTextRuns(text)).toEqual(runs);
    expect(engine.canUndo()).toBe(false);
    expect(changed).not.toHaveBeenCalled();
  });

  it("separates image source replacement from crop styling and inherits through fill ownership", () => {
    const { engine, graphic, fill } = imageGraphic();
    engine.block.setCapabilities(graphic, { styleEditable: false });

    engine.block.updateFillImage(graphic, { src: "after.png" });
    expect(engine.block.getProperty(fill, FILL_IMAGE_SRC)).toBe("after.png");
    expect(() => engine.block.updateFillImage(graphic, { mode: "fit" })).toThrowError(
      expect.objectContaining({ blockId: fill, blockedBy: graphic, capability: "styleEditable" }),
    );

    engine.block.setCapabilities(graphic, {
      styleEditable: true,
      contentReplaceable: false,
    });
    engine.block.setFloat(graphic, CROP_X, 10);
    expect(() => engine.block.updateFillImage(graphic, { src: "blocked.png" })).toThrowError(
      expect.objectContaining({ capability: "contentReplaceable" }),
    );
  });

  it("enforces fill owner and direct command paths before mutation", () => {
    const { engine, graphic, fill } = imageGraphic();
    const replacement = engine.block.createFill("color");
    engine.block.setCapabilities(graphic, { styleEditable: false });
    engine.clearHistory();

    expect(() =>
      engine.exec(
        new SetPropertyCommand(engine._getBlockStore(), fill, FILL_SOLID_COLOR, {
          r: 1,
          g: 0,
          b: 0,
          a: 1,
        }),
      ),
    ).toThrowError(expect.objectContaining({ blockedBy: graphic, capability: "styleEditable" }));
    expect(() =>
      engine.exec(new SetFillCommand(engine._getBlockStore(), graphic, replacement)),
    ).toThrow(BlockCapabilityError);
    expect(engine.block.getFill(graphic)).toBe(fill);
    expect(engine.canUndo()).toBe(false);
  });

  it("round-trips restrictions and preserves their undo and redo behavior", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    const page = engine.scene.getCurrentPage()!;
    engine.block.setCapabilities(page, {
      textEditable: false,
      contentReplaceable: false,
      styleEditable: false,
    });
    engine.undo();
    expect(engine.block.getCapabilities(page).styleEditable).toBe(true);
    engine.redo();
    expect(engine.block.getCapabilities(page)).toMatchObject({
      textEditable: false,
      contentReplaceable: false,
      styleEditable: false,
    });

    const restored = new EditxEngine();
    await restored.document.loadFromString(engine.document.saveToString());
    expect(restored.block.getCapabilities(page).contentReplaceable).toBe(false);
  });

  it("whitelists generic capability writes and omits explicit true values", () => {
    const engine = new EditxEngine();
    const id = engine.block.create("graphic");
    engine.block.setBool(id, "capability/styleEditable", false);
    expect(engine.block.getCapabilities(id).styleEditable).toBe(false);
    engine.block.setBool(id, "capability/styleEditable", true);
    expect(engine.block.findAllProperties(id)).not.toContain("capability/styleEditable");
    expect(() => engine.block.setBool(id, "capability/plugin", false)).toThrow(TypeError);
    expect(() => engine.block.setString(id, "capability/movable", "false")).toThrow(TypeError);
  });

  it("guards direct attached-resource destruction without gating owner destruction", () => {
    const { engine, graphic, fill } = imageGraphic();
    const shape = engine.block.createShape("rect");
    const effect = engine.block.createEffect("filter");
    engine.block.setShape(graphic, shape);
    engine.block.appendEffect(graphic, effect);
    engine.block.setCapabilities(graphic, { styleEditable: false });
    engine.clearHistory();

    for (const resource of [fill, shape, effect]) {
      expect(() =>
        engine.exec(new DestroyBlockCommand(engine._getBlockStore(), resource)),
      ).toThrowError(expect.objectContaining({ capability: "styleEditable", blockedBy: graphic }));
      expect(engine.block.exists(resource)).toBe(true);
    }
    expect(engine.block.getFill(graphic)).toBe(fill);
    expect(engine.canUndo()).toBe(false);

    engine.block.setCapabilities(fill, { styleEditable: false });
    engine.block.setCapabilities(graphic, { styleEditable: true });
    engine.clearHistory();
    expect(() =>
      engine.exec(new DestroyBlockCommand(engine._getBlockStore(), graphic)),
    ).not.toThrow();
    expect(engine.block.exists(graphic)).toBe(false);
    for (const resource of [fill, shape, effect]) expect(engine.block.exists(resource)).toBe(false);
  });

  it("preflights replacement subtree deletion before creating or detaching resources", () => {
    const { engine, graphic, fill } = imageGraphic();
    const shape = engine.block.createShape("rect");
    engine.block.setShape(graphic, shape);
    engine.clearHistory();
    const idsBefore = engine._getBlockStore().getAllBlockIds();

    engine.block.setCapabilities(fill, { deletable: false });
    engine.clearHistory();
    expect(() => engine.block.changeFillKind(graphic, "color")).toThrowError(
      expect.objectContaining({ blockId: fill, capability: "deletable" }),
    );
    expect(engine.block.getFill(graphic)).toBe(fill);
    expect(engine._getBlockStore().getAllBlockIds()).toEqual(idsBefore);
    expect(engine.canUndo()).toBe(false);

    engine.block.setCapabilities(fill, { deletable: true });
    engine.block.setCapabilities(graphic, { deletable: false });
    engine.clearHistory();
    expect(() => engine.block.setShapeGeometry(graphic, { type: "ellipse" })).toThrowError(
      expect.objectContaining({ blockId: shape, blockedBy: graphic }),
    );
    expect(engine.block.getShape(graphic)).toBe(shape);
    expect(engine._getBlockStore().getAllBlockIds()).toEqual(idsBefore);
    expect(engine.canUndo()).toBe(false);
  });

  it("balances replacement batches when execution fails after preflight", () => {
    const { engine, graphic } = imageGraphic();
    const error = new Error("injected command failure");
    const exec = vi.spyOn(engine, "exec").mockImplementationOnce(() => {
      throw error;
    });

    expect(() => engine.block.changeFillKind(graphic, "color")).toThrow(error);
    exec.mockRestore();
    engine.block.setOpacity(graphic, 0.5);
    engine.undo();
    expect(engine.block.getOpacity(graphic)).toBe(1);
  });

  it("preauthorizes active-session bold and italic toggles before Lexical mutation", async () => {
    const engine = new EditxEngine();
    const text = engine.block.create("text");
    engine.block.setProperty(text, TEXT_RUNS, [{ text: "Hello", style: {} }]);
    const session = engine.block.beginTextEditing(text);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const before = editorStateToRuns(session.editor.getEditorState());
    engine.block.setCapabilities(text, { styleEditable: false });
    engine.clearHistory();

    expect(() => engine.block.toggleBoldText(text, 0, 5)).toThrow(BlockCapabilityError);
    expect(() => engine.block.toggleItalicText(text, 0, 5)).toThrow(BlockCapabilityError);
    expect(editorStateToRuns(session.editor.getEditorState())).toEqual(before);
    expect(engine.block.getTextRuns(text)).toEqual(before);
    expect(engine.canUndo()).toBe(false);
  });
});
