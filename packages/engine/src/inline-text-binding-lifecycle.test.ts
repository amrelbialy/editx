import { describe, expect, it } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Lifecycle", description: "", tags: [], preview: null };

async function setup() {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const variableId = engine.template.createVariable({
    type: "text",
    key: "name",
    required: false,
    defaultValue: "Ada",
  });
  const groupId = engine.block.create("group");
  const blockId = engine.block.create("text");
  engine.block.appendChild(engine.getActivePage()!, groupId);
  engine.block.appendChild(groupId, blockId);
  const bindingId = engine.template.createInlineTextBinding({
    blockId,
    property: "text",
    source: [
      {
        kind: "variable",
        variableId,
        stylePattern: [{ weight: 1, style: { fill: "#123456" } }],
      },
    ],
  });
  return { engine, variableId, groupId, blockId, bindingId };
}

describe("inline text binding lifecycle and validation", () => {
  it("deep-copies subtree bindings and cascades destruction in undoable batches", async () => {
    const { engine, variableId, groupId, blockId, bindingId } = await setup();
    engine.clearHistory();
    const copy = engine.block.duplicate(groupId);
    const copiedText = engine.block.getChildren(copy)[0];
    const copied = engine.template.getInlineTextBindingForBlock(copiedText)!;
    expect(copied.id).not.toBe(bindingId);
    expect(copied.source[0]).toMatchObject({ kind: "variable", variableId });
    engine.undo();
    expect(engine.template.getInlineTextBindingForBlock(copiedText)).toBeNull();
    engine.redo();
    expect(engine.template.getInlineTextBindingForBlock(copiedText)?.id).toBe(copied.id);

    engine.clearHistory();
    engine.block.destroy(groupId);
    expect(engine.template.getInlineTextBindingForBlock(blockId)).toBeNull();
    engine.undo();
    expect(engine.template.getInlineTextBindingForBlock(blockId)?.id).toBe(bindingId);
  });

  it("applies the same lifecycle to page duplication and deletion", async () => {
    const { engine, variableId, groupId } = await setup();
    const pageId = engine.getActivePage()!;
    engine.scene.addPage();
    engine.scene.setActivePage(pageId);
    const copy = engine.scene.duplicatePage(pageId);
    const copiedGroup = engine.block.getChildren(copy).find((id) => id !== groupId)!;
    const copiedText = engine.block.getChildren(copiedGroup)[0];
    expect(engine.template.getInlineTextBindingForBlock(copiedText)?.source[0]).toMatchObject({
      variableId,
    });
    engine.scene.removePage(copy);
    expect(engine.template.getInlineTextBindingForBlock(copiedText)).toBeNull();
    engine.undo();
    expect(engine.template.getInlineTextBindingForBlock(copiedText)).not.toBeNull();
  });

  it("rejects missing refs, non-text refs, empty sources, and cross-collection targets", async () => {
    const { engine, variableId, blockId } = await setup();
    const other = engine.block.create("text");
    engine.block.appendChild(engine.getActivePage()!, other);
    const numberId = engine.template.createVariable({
      type: "number",
      key: "count",
      required: false,
      defaultValue: 1,
    });
    expect(() =>
      engine.template.createInlineTextBinding({
        blockId: other,
        property: "text",
        source: [{ kind: "literal", text: "only", style: {} }],
      }),
    ).toThrow();
    expect(() =>
      engine.template.createInlineTextBinding({
        blockId: other,
        property: "text",
        source: [
          {
            kind: "variable",
            variableId: numberId,
            stylePattern: [{ weight: 1, style: {} }],
          },
        ],
      }),
    ).toThrow();
    expect(() =>
      engine.template.createBinding({ variableId, blockId, property: "text" }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_BINDING" }));
  });

  it("reports precise persisted paths for broken refs and duplicate targets", async () => {
    const { engine } = await setup();
    const payload = JSON.parse(engine.document.saveToString());
    payload.inlineTextBindings[0].source[0].variableId = "missing";
    await expect(engine.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({
          path: ["inlineTextBindings", 0, "source", 0, "variableId"],
        }),
      ]),
    });

    const valid = JSON.parse(engine.document.saveToString());
    valid.inlineTextBindings.push({
      ...valid.inlineTextBindings[0],
      id: "duplicate-target",
    });
    await expect(engine.document.loadFromString(JSON.stringify(valid))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["inlineTextBindings", 1, "blockId"] }),
      ]),
    });
  });
});
