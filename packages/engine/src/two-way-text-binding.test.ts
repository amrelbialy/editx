import { describe, expect, it, vi } from "vitest";
import { TEXT_CONTENT, TEXT_RUNS } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Two-way", description: "", tags: [], preview: null };

async function setup() {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const variableId = engine.template.createVariable({
    type: "text",
    key: "headline",
    required: false,
    defaultValue: "Hello",
  });
  const blockId = engine.block.create("text");
  engine.block.setProperty(blockId, TEXT_RUNS, [{ text: "Authored", style: { fill: "#ff0000" } }]);
  engine.block.appendChild(engine.getActivePage()!, blockId);
  const bindingId = engine.template.createBinding({
    variableId,
    blockId,
    property: "text",
  });
  return { engine, variableId, blockId, bindingId };
}

describe("two-way text bindings", () => {
  it("defaults one-way and changes direction undoably without changing its stable id", async () => {
    const { engine, blockId, bindingId } = await setup();
    expect(engine.template.getBinding(bindingId).direction).toBe("one-way");
    engine.clearHistory();

    engine.template.setBindingDirection(bindingId, "one-way");
    expect(engine.canUndo()).toBe(false);
    engine.template.setBindingDirection(bindingId, "two-way");
    expect(engine.template.getBinding(bindingId)).toMatchObject({
      id: bindingId,
      direction: "two-way",
    });
    engine.undo();
    expect(engine.template.getBinding(bindingId).direction).toBe("one-way");
    engine.redo();
    expect(engine.template.getBindingForBlock(blockId)).toMatchObject({
      id: bindingId,
      direction: "two-way",
    });

    const copy = engine.block.duplicate(blockId);
    expect(engine.template.getBindingForBlock(copy)).toMatchObject({
      direction: "two-way",
      variableId: engine.template.getBinding(bindingId).variableId,
    });
  });

  it("preserves edited runs and propagates whole and inline targets with local styles", async () => {
    const { engine, variableId, blockId, bindingId } = await setup();
    const pageId = engine.getActivePage()!;
    const sibling = engine.block.create("text");
    engine.block.setProperty(sibling, TEXT_RUNS, [{ text: "Sibling", style: { fill: "#00ff00" } }]);
    engine.block.appendChild(pageId, sibling);
    const siblingBinding = engine.template.createBinding({
      variableId,
      blockId: sibling,
      property: "text",
    });
    const inline = engine.block.create("text");
    engine.block.appendChild(pageId, inline);
    engine.template.createInlineTextBinding({
      blockId: inline,
      property: "text",
      source: [
        { kind: "literal", text: "Value: ", style: {} },
        {
          kind: "variable",
          variableId,
          stylePattern: [{ weight: 1, style: { fill: "#0000ff" } }],
        },
      ],
    });
    const siblingPattern = engine.template.getBinding(siblingBinding).stylePattern;
    engine.template.setBindingDirection(bindingId, "two-way");
    engine.clearHistory();

    const editedRuns = [
      { text: "N", style: { fill: "#111111" } },
      { text: "ew", style: { fill: "#222222" } },
    ];
    engine.block.setProperty(blockId, TEXT_RUNS, editedRuns);

    expect(engine.template.getVariable(variableId).currentValue).toBe("New");
    expect(engine.block.getTextRuns(blockId)).toEqual(editedRuns);
    expect(engine.block.getTextRuns(sibling)).toEqual([
      { text: "New", style: { fill: "#00ff00" } },
    ]);
    expect(engine.block.getTextRuns(inline)).toEqual([
      { text: "Value: ", style: {} },
      { text: "New", style: { fill: "#0000ff" } },
    ]);
    expect(engine.template.getBinding(siblingBinding).stylePattern).toEqual(siblingPattern);
    expect(engine.template.getBinding(bindingId).stylePattern).toEqual([
      { weight: 1, style: { fill: "#111111" } },
      { weight: 2, style: { fill: "#222222" } },
    ]);
  });

  it("routes setString through runs, stores empty string, and emits direct undo/redo changes", async () => {
    const { engine, variableId, blockId, bindingId } = await setup();
    engine.template.setBindingDirection(bindingId, "two-way");
    engine.clearHistory();
    const events = vi.fn();
    engine.event.subscribeVariableChanges(events);

    engine.block.setString(blockId, TEXT_CONTENT, "");
    expect(engine.template.getVariable(variableId).currentValue).toBe("");
    expect(engine.block.getTextRuns(blockId)).toEqual([]);
    expect(engine.block.getProperty(blockId, TEXT_CONTENT)).toBeUndefined();
    engine.undo();
    engine.redo();
    expect(events.mock.calls.map(([event]) => [event.origin, event.source])).toEqual([
      ["edit", "direct"],
      ["undo", "direct"],
      ["redo", "direct"],
    ]);
  });

  it("keeps no-ops silent and publishes one net direct event for a batch", async () => {
    const { engine, variableId, blockId, bindingId } = await setup();
    engine.template.setBindingDirection(bindingId, "two-way");
    engine.clearHistory();
    const events = vi.fn();
    engine.event.subscribeVariableChanges(events);

    engine.block.setString(blockId, TEXT_CONTENT, "Hello");
    expect(engine.canUndo()).toBe(false);
    expect(events).not.toHaveBeenCalled();

    engine.beginBatch();
    engine.block.setString(blockId, TEXT_CONTENT, "First");
    engine.block.setString(blockId, TEXT_CONTENT, "Second");
    engine.endBatch();
    expect(events).toHaveBeenCalledOnce();
    expect(events.mock.calls[0][0]).toMatchObject({
      origin: "edit",
      source: "direct",
      changes: [{ variableId, before: "Hello", after: "Second" }],
    });
  });

  it("prevalidates every target before changing the variable or any text", async () => {
    const { engine, variableId, blockId, bindingId } = await setup();
    const sibling = engine.block.create("text");
    engine.block.appendChild(engine.getActivePage()!, sibling);
    engine.template.createBinding({ variableId, blockId: sibling, property: "text" });
    engine.template.setBindingDirection(bindingId, "two-way");
    engine.block.setCapabilities(sibling, { textEditable: false });
    const before = engine.block.getTextRuns(blockId);
    engine.clearHistory();

    expect(() => engine.block.insertTextAt(blockId, 5, "!")).toThrow();
    expect(engine.template.getVariable(variableId).currentValue).toBe("Hello");
    expect(engine.block.getTextRuns(blockId)).toEqual(before);
    expect(engine.block.getTextContent(sibling)).toBe("Hello");
    expect(engine.canUndo()).toBe(false);
  });

  it("keeps one-way and inline direct-edit rejection semantics", async () => {
    const { engine, blockId } = await setup();
    expect(() => engine.block.insertTextAt(blockId, 0, "x")).toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
  });
});
