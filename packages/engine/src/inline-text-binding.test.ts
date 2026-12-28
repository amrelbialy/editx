import { describe, expect, it } from "vitest";
import { TEXT_RUNS } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Inline", description: "", tags: [], preview: null };

async function setup(first: string | null = "Ada", second: string | null = "Lovelace") {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const firstId = engine.template.createVariable({
    type: "text",
    key: "first",
    required: true,
    defaultValue: first,
  });
  const secondId = engine.template.createVariable({
    type: "text",
    key: "second",
    required: true,
    defaultValue: second,
  });
  const blockId = engine.block.create("text");
  engine.block.appendChild(engine.getActivePage()!, blockId);
  return { engine, firstId, secondId, blockId };
}

describe("inline text bindings", () => {
  it("canonicalizes authored source and resolves literals and references", async () => {
    const { engine, firstId, blockId } = await setup();
    const id = engine.template.createInlineTextBinding({
      blockId,
      property: "text",
      source: [
        { kind: "literal", text: "", style: { fill: "#111111" } },
        { kind: "literal", text: "Hello", style: { fill: "#111111" } },
        { kind: "literal", text: " ", style: { fill: "#111111" } },
        {
          kind: "variable",
          variableId: firstId,
          stylePattern: [
            { weight: 2, style: { fill: "#222222" } },
            { weight: 4, style: { fill: "#333333" } },
          ],
        },
      ],
    });

    expect(engine.template.getInlineTextBinding(id).source).toEqual([
      { kind: "literal", text: "Hello ", style: { fill: "#111111" } },
      {
        kind: "variable",
        variableId: firstId,
        stylePattern: [
          { weight: 1, style: { fill: "#222222" } },
          { weight: 2, style: { fill: "#333333" } },
        ],
      },
    ]);
    expect(engine.block.getTextRuns(blockId)).toEqual([
      { text: "Hello ", style: { fill: "#111111" } },
      { text: "A", style: { fill: "#222222" } },
      { text: "da", style: { fill: "#333333" } },
    ]);
    const snapshot = engine.template.getInlineTextBinding(id);
    expect(Object.isFrozen(snapshot.source)).toBe(true);
    expect(Object.isFrozen(snapshot.source[0])).toBe(true);
  });

  it("updates source explicitly and rejects all generic text edits", async () => {
    const { engine, firstId, blockId } = await setup();
    const id = engine.template.createInlineTextBinding({
      blockId,
      property: "text",
      source: [
        {
          kind: "variable",
          variableId: firstId,
          stylePattern: [{ weight: 1, style: {} }],
        },
      ],
    });
    engine.clearHistory();

    expect(() => engine.block.insertTextAt(blockId, 0, "x")).toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
    expect(() => engine.block.setTextColor(blockId, 0, 1, "#ffffff")).toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
    engine.template.setInlineTextBindingSource(id, [
      { kind: "literal", text: "Hi ", style: {} },
      {
        kind: "variable",
        variableId: firstId,
        stylePattern: [{ weight: 1, style: {} }],
      },
    ]);
    expect(engine.block.getTextContent(blockId)).toBe("Hi Ada");
    engine.undo();
    expect(engine.block.getTextContent(blockId)).toBe("Ada");
  });

  it("updates whole and inline targets atomically and cascades variable removal", async () => {
    const { engine, firstId, secondId, blockId } = await setup();
    const whole = engine.block.create("text");
    engine.block.appendChild(engine.getActivePage()!, whole);
    engine.template.createBinding({ variableId: firstId, blockId: whole, property: "text" });
    engine.template.createInlineTextBinding({
      blockId,
      property: "text",
      source: [
        {
          kind: "variable",
          variableId: firstId,
          stylePattern: [{ weight: 1, style: {} }],
        },
        { kind: "literal", text: " ", style: {} },
        {
          kind: "variable",
          variableId: secondId,
          stylePattern: [{ weight: 1, style: {} }],
        },
      ],
    });
    engine.clearHistory();

    engine.template.setVariableValue(firstId, "Grace");
    expect(engine.block.getTextContent(whole)).toBe("Grace");
    expect(engine.block.getTextContent(blockId)).toBe("Grace Lovelace");
    engine.undo();
    expect(engine.block.getTextContent(whole)).toBe("Ada");
    expect(engine.block.getTextContent(blockId)).toBe("Ada Lovelace");

    engine.clearHistory();
    engine.template.removeVariable(secondId);
    expect(engine.template.getInlineTextBindingForBlock(blockId)).toBeNull();
    expect(engine.block.getTextContent(blockId)).toBe("Ada Lovelace");
    engine.undo();
    expect(engine.template.getInlineTextBindingForBlock(blockId)).not.toBeNull();
  });

  it("reports unresolved required variables and every source location", async () => {
    const { engine, firstId, secondId, blockId } = await setup(null, null);
    engine.template.createInlineTextBinding({
      blockId,
      property: "text",
      source: [
        {
          kind: "variable",
          variableId: firstId,
          stylePattern: [{ weight: 1, style: {} }],
        },
        {
          kind: "variable",
          variableId: firstId,
          stylePattern: [{ weight: 1, style: {} }],
        },
      ],
    });
    const unresolved = engine.template.listUnresolvedRequiredVariables();
    expect(unresolved.map(({ variable }) => variable.id)).toEqual([firstId, secondId]);
    expect(unresolved[0].locations).toHaveLength(2);
    expect(unresolved[1].locations).toEqual([]);
    engine.template.setVariableValue(secondId, "");
    expect(engine.template.listUnresolvedRequiredVariables()).toHaveLength(1);
  });

  it("round-trips v4 archives, derives runs on load, and migrates v3", async () => {
    const { engine, firstId, blockId } = await setup();
    engine.template.createInlineTextBinding({
      blockId,
      property: "text",
      source: [
        { kind: "literal", text: "Hi ", style: {} },
        {
          kind: "variable",
          variableId: firstId,
          stylePattern: [{ weight: 1, style: {} }],
        },
      ],
    });
    const payload = JSON.parse(engine.document.saveToString());
    expect(payload.schemaVersion).toBe(9);
    const targetBlock = payload.scene.blocks.find(({ id }: { id: number }) => id === blockId);
    targetBlock.properties[TEXT_RUNS] = [{ text: "stale", style: {} }];

    const restored = new EditxEngine();
    await restored.document.loadFromString(JSON.stringify(payload));
    expect(restored.block.getTextContent(blockId)).toBe("Hi Ada");
    const archived = new EditxEngine();
    await archived.document.loadFromArchive(engine.document.saveToArchive());
    expect(archived.template.listInlineTextBindings()).toEqual(
      engine.template.listInlineTextBindings(),
    );

    payload.schemaVersion = 3;
    delete payload.inlineTextBindings;
    await restored.document.loadFromString(JSON.stringify(payload));
    expect(restored.template.listInlineTextBindings()).toEqual([]);
    expect(JSON.parse(restored.document.saveToString()).inlineTextBindings).toEqual([]);
  });
});
