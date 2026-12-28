import { describe, expect, it } from "vitest";
import { TEXT_CONTENT, TEXT_RUNS } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Bindings", description: "", tags: [], preview: null };

async function setup(value: string | null = "Hello") {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const variableId = engine.template.createVariable({
    type: "text",
    key: "headline",
    required: false,
    defaultValue: value,
  });
  const pageId = engine.getActivePage()!;
  const blockId = engine.block.create("text");
  engine.block.setProperty(blockId, TEXT_RUNS, [{ text: "Authored", style: { fill: "#123456" } }]);
  engine.block.appendChild(pageId, blockId);
  engine.clearHistory();
  return { engine, variableId, pageId, blockId };
}

describe("one-way text bindings", () => {
  it("creates and resolves a binding immediately, including null as empty text", async () => {
    const { engine, variableId, blockId } = await setup(null);
    const bindingId = engine.template.createBinding({
      variableId,
      blockId,
      property: "text",
    });

    expect(engine.block.getTextContent(blockId)).toBe("");
    expect(engine.template.getBinding(bindingId)).toEqual({
      id: bindingId,
      variableId,
      blockId,
      property: "text",
      direction: "one-way",
      stylePattern: [{ weight: 1, style: { fill: "#123456" } }],
    });
    engine.undo();
    expect(engine.template.listBindings()).toEqual([]);
    expect(engine.block.getTextContent(blockId)).toBe("Authored");
    engine.redo();
    expect(engine.block.getTextContent(blockId)).toBe("");
  });

  it("updates a variable and all targets in one history step without rewriting bindings", async () => {
    const { engine, variableId, pageId, blockId } = await setup();
    const second = engine.block.create("text");
    engine.block.appendChild(pageId, second);
    const firstBinding = engine.template.createBinding({
      variableId,
      blockId,
      property: "text",
    });
    const secondBinding = engine.template.createBinding({
      variableId,
      blockId: second,
      property: "text",
    });
    const authored = engine.template.listBindings();
    engine.clearHistory();

    engine.template.setVariableValue(variableId, "Updated");
    expect(engine.block.getTextContent(blockId)).toBe("Updated");
    expect(engine.block.getTextContent(second)).toBe("Updated");
    expect(engine.template.listBindings()).toEqual(authored);
    expect(engine.template.listBindings().map(({ id }) => id)).toEqual([
      firstBinding,
      secondBinding,
    ]);
    engine.undo();
    expect(engine.template.getVariable(variableId).currentValue).toBe("Hello");
    expect(engine.block.getTextContent(blockId)).toBe("Hello");
    expect(engine.block.getTextContent(second)).toBe("Hello");
  });

  it("rejects direct content edits while allowing style-only edits and retaining text on unbind", async () => {
    const { engine, variableId, blockId } = await setup();
    const bindingId = engine.template.createBinding({
      variableId,
      blockId,
      property: "text",
    });
    engine.clearHistory();

    expect(() => engine.block.insertTextAt(blockId, 0, "No")).toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
    expect(() =>
      engine.block.setProperty(blockId, TEXT_RUNS, [{ text: "No", style: {} }]),
    ).toThrowError(expect.objectContaining({ code: "INVALID_BINDING" }));
    expect(() => engine.block.setString(blockId, TEXT_CONTENT, "No")).toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
    engine.block.setTextColor(blockId, 0, 5, "#abcdef");
    expect(engine.block.getTextRuns(blockId)[0].style.fill).toBe("#abcdef");

    engine.template.removeBinding(bindingId);
    expect(engine.block.getTextContent(blockId)).toBe("Hello");
    engine.block.insertTextAt(blockId, 5, "!");
    expect(engine.block.getTextContent(blockId)).toBe("Hello!");
  });

  it("rejects incompatible variables, targets, duplicate targets, and missing references", async () => {
    const { engine, variableId, pageId, blockId } = await setup();
    const numberId = engine.template.createVariable({
      type: "number",
      key: "count",
      required: false,
      defaultValue: 1,
    });
    expect(() =>
      engine.template.createBinding({ variableId: numberId, blockId, property: "text" }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_BINDING" }));
    expect(() =>
      engine.template.createBinding({ variableId, blockId: pageId, property: "text" }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_BINDING" }));
    engine.template.createBinding({ variableId, blockId, property: "text" });
    expect(() =>
      engine.template.createBinding({ variableId, blockId, property: "text" }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_BINDING" }));
    expect(() => engine.template.getBinding("missing")).toThrowError(
      expect.objectContaining({ code: "BINDING_NOT_FOUND" }),
    );
  });

  it("removes variable bindings atomically and restores both on undo", async () => {
    const { engine, variableId, blockId } = await setup();
    engine.template.createBinding({ variableId, blockId, property: "text" });
    engine.clearHistory();

    engine.template.removeVariable(variableId);
    expect(engine.template.listVariables()).toEqual([]);
    expect(engine.template.listBindings()).toEqual([]);
    engine.undo();
    expect(engine.template.getVariable(variableId).key).toBe("headline");
    expect(engine.template.getBindingForBlock(blockId)?.variableId).toBe(variableId);
  });

  it("removes subtree bindings with destruction and copies them with fresh remapped ids", async () => {
    const { engine, variableId, pageId, blockId } = await setup();
    const group = engine.block.create("group");
    engine.block.appendChild(pageId, group);
    engine.block.removeChild(pageId, blockId);
    engine.block.appendChild(group, blockId);
    const sourceBinding = engine.template.createBinding({
      variableId,
      blockId,
      property: "text",
    });
    engine.clearHistory();

    const copy = engine.block.duplicate(group);
    const [copiedText] = engine.block.getChildren(copy);
    const copiedBinding = engine.template.getBindingForBlock(copiedText)!;
    expect(copiedBinding.id).not.toBe(sourceBinding);
    expect(copiedBinding.variableId).toBe(variableId);
    engine.undo();
    expect(engine.template.getBindingForBlock(copiedText)).toBeNull();
    engine.redo();
    expect(engine.template.getBindingForBlock(copiedText)?.id).toBe(copiedBinding.id);

    engine.clearHistory();
    engine.block.destroy(group);
    expect(engine.template.getBindingForBlock(blockId)).toBeNull();
    engine.undo();
    expect(engine.template.getBindingForBlock(blockId)?.id).toBe(sourceBinding);
  });

  it("applies binding lifecycle semantics to page duplication and removal", async () => {
    const { engine, variableId, pageId, blockId } = await setup();
    engine.template.createBinding({ variableId, blockId, property: "text" });
    engine.scene.addPage();
    engine.scene.setActivePage(pageId);
    engine.clearHistory();

    const copy = engine.scene.duplicatePage(pageId);
    const [copiedText] = engine.block.getChildren(copy);
    expect(engine.template.getBindingForBlock(copiedText)?.variableId).toBe(variableId);
    engine.scene.removePage(copy);
    expect(engine.template.getBindingForBlock(copiedText)).toBeNull();
    engine.undo();
    expect(engine.template.getBindingForBlock(copiedText)?.variableId).toBe(variableId);
  });

  it("round-trips bindings through JSON and archives and rejects broken references", async () => {
    const { engine, variableId, blockId } = await setup();
    engine.template.createBinding({ variableId, blockId, property: "text" });
    const payload = JSON.parse(engine.document.saveToString());
    expect(payload).toMatchObject({
      schemaVersion: 9,
      imagePlaceholders: [],
      bindings: [{ variableId, blockId }],
      inlineTextBindings: [],
      propertyBindings: [],
      imageBindings: [],
    });

    const archive = engine.document.saveToArchive();
    const restored = new EditxEngine();
    await restored.document.loadFromArchive(archive);
    expect(restored.template.listBindings()).toEqual(engine.template.listBindings());

    payload.bindings[0].blockId = 999_999;
    await expect(restored.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["bindings", 0, "blockId"] }),
      ]),
    });
  });
});
