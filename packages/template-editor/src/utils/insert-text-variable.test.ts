import { EDITX_TEMPLATE_KIND, EditxEngine, TEXT_RUNS } from "@editx/engine";
import { expect, it } from "vitest";
import { insertTextVariable } from "./insert-text-variable";

it.each([
  [{ from: 7, to: 7 }, "Hello, MayaWorld!"],
  [{ from: 7, to: 12 }, "Hello, Maya!"],
  [{ from: 0, to: 13 }, "Maya"],
])("inserts a variable in the selected range %j and undoes the edit", async (range, expected) => {
  const engine = new EditxEngine();
  try {
    await engine.scene.create();
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Campaign", description: "", tags: [], preview: null },
    });
    const [page] = engine.scene.getPages();
    const blockId = engine.block.addText(page, 0, 0, 120, 40);
    const runs = [
      { text: "Hello, ", style: { fontSize: 16 } },
      { text: "World", style: { fontWeight: "bold" } },
      { text: "!", style: { fill: "#ff0000" } },
    ];
    engine.block.setProperty(blockId, TEXT_RUNS, runs);
    const id = engine.template.createVariable({
      key: "First name",
      type: "text",
      defaultValue: "Maya",
      required: false,
    });
    engine.clearHistory();
    insertTextVariable(engine, blockId, range, id);
    expect(engine.block.getTextContent(blockId)).toBe(expected);
    expect(engine.template.getInlineTextBindingForBlock(blockId)?.source).toContainEqual(
      expect.objectContaining({ kind: "variable", variableId: id }),
    );
    if (range.from > 0) {
      expect(engine.block.getTextRuns(blockId)).toContainEqual({
        text: "!",
        style: { fill: "#ff0000" },
      });
    }
    engine.undo();
    expect(engine.block.getTextRuns(blockId)).toEqual(runs);
    expect(engine.template.getInlineTextBindingForBlock(blockId)).toBeNull();
  } finally {
    engine.dispose();
  }
});
