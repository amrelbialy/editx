import { describe, expect, it, vi } from "vitest";
import { STROKE_COLOR } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Colors", description: "", tags: [], preview: null };
const red = { r: 1, g: 0, b: 0, a: 1 };
const blue = { r: 0, g: 0, b: 1, a: 1 };
const green = { r: 0, g: 1, b: 0, a: 1 };

async function setup() {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const page = engine.getActivePage()!;
  const first = engine.block.create("graphic");
  const second = engine.block.create("graphic");
  let firstFill = -1;
  for (const block of [first, second]) {
    const fill = engine.block.createFill("color");
    if (block === first) firstFill = fill;
    engine.block.setFill(block, fill);
    engine.block.appendChild(page, block);
    engine.block.setStrokeColor(block, red);
  }
  const variableId = engine.template.createVariable({
    type: "color",
    key: "accent",
    required: false,
    defaultValue: red,
  });
  const firstBinding = engine.template.createPropertyBinding({
    variableId,
    blockId: first,
    property: "strokeColor",
  });
  engine.template.createPropertyBinding({
    variableId,
    blockId: second,
    property: "strokeColor",
  });
  return { engine, page, first, second, firstFill, variableId, firstBinding };
}

describe("two-way color property bindings", () => {
  it("defaults one-way and changes supported directions undoably with stable ids", async () => {
    const { engine, firstBinding } = await setup();
    expect(engine.template.getPropertyBinding(firstBinding).direction).toBe("one-way");
    engine.clearHistory();
    engine.template.setPropertyBindingDirection(firstBinding, "two-way");
    expect(engine.template.getPropertyBinding(firstBinding)).toMatchObject({
      id: firstBinding,
      direction: "two-way",
    });
    engine.undo();
    expect(engine.template.getPropertyBinding(firstBinding).direction).toBe("one-way");
    engine.redo();
    const copy = engine.block.duplicate(engine.template.getPropertyBinding(firstBinding).blockId);
    expect(engine.template.getPropertyBindingForTarget(copy, "strokeColor")).toMatchObject({
      direction: "two-way",
    });

    const opacity = engine.template.createVariable({
      type: "number",
      key: "opacity",
      required: false,
      defaultValue: 1,
    });
    const id = engine.template.createPropertyBinding({
      variableId: opacity,
      blockId: engine.getActivePage()!,
      property: "opacity",
    });
    expect(() =>
      engine.template.createPropertyBinding({
        variableId: opacity,
        blockId: engine.getActivePage()!,
        property: "opacity",
        direction: "two-way",
      }),
    ).toThrow();
    expect(() => engine.template.setPropertyBindingDirection(id, "two-way")).toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
  });

  it("propagates direct colors atomically with typed direct events and undo/redo", async () => {
    const { engine, first, second, variableId, firstBinding } = await setup();
    engine.template.setPropertyBindingDirection(firstBinding, "two-way");
    engine.clearHistory();
    const events = vi.fn();
    engine.event.subscribeVariableChanges(events);

    engine.block.setColor(first, STROKE_COLOR, blue);
    expect(engine.template.getVariable(variableId).currentValue).toEqual(blue);
    expect(engine.block.getStrokeColor(second)).toEqual(blue);
    engine.undo();
    engine.redo();
    expect(events.mock.calls.map(([event]) => [event.origin, event.source])).toEqual([
      ["edit", "direct"],
      ["undo", "direct"],
      ["redo", "direct"],
    ]);
    expect(events.mock.calls[0][0].changes[0]).toMatchObject({
      variableId,
      before: red,
      after: blue,
    });
  });

  it("keeps one-way rejection and equal writes silent", async () => {
    const { engine, first, firstBinding } = await setup();
    engine.clearHistory();
    engine.block.setStrokeColor(first, red);
    expect(engine.canUndo()).toBe(false);
    expect(() => engine.block.setStrokeColor(first, blue)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
    engine.template.setPropertyBindingDirection(firstBinding, "two-way");
    engine.clearHistory();
    engine.block.setStrokeColor(first, red);
    expect(engine.canUndo()).toBe(false);
  });

  it("updates page name and two-way background in one history command", async () => {
    const { engine, page } = await setup();
    const originalName = engine.scene.getPageProperties(page).name;
    const variableId = engine.template.createVariable({
      type: "color",
      key: "background",
      required: false,
      defaultValue: red,
    });
    engine.scene.setPageProperties(page, { backgroundColor: red });
    engine.template.createPropertyBinding({
      variableId,
      blockId: page,
      property: "fillColor",
      direction: "two-way",
    });
    engine.clearHistory();

    engine.scene.setPageProperties(page, { name: "Cover", backgroundColor: green });
    expect(engine.scene.getPageProperties(page)).toMatchObject({
      name: "Cover",
      backgroundColor: green,
    });
    expect(engine.template.getVariable(variableId).currentValue).toEqual(green);
    engine.undo();
    expect(engine.scene.getPageProperties(page)).toMatchObject({
      name: originalName,
      backgroundColor: red,
    });
    expect(engine.template.getVariable(variableId).currentValue).toEqual(red);
    expect(engine.canUndo()).toBe(false);
  });

  it("recognizes a shared physical fill through every owner", async () => {
    const { engine, page, first, firstFill } = await setup();
    const owner = engine.block.create("graphic");
    engine.block.setFill(owner, firstFill);
    engine.block.appendChild(page, owner);
    const variableId = engine.template.createVariable({
      type: "color",
      key: "shared-fill",
      required: false,
      defaultValue: red,
    });
    engine.template.createPropertyBinding({
      variableId,
      blockId: first,
      property: "fillColor",
      direction: "two-way",
    });
    const replacement = engine.block.createFill("color");
    expect(() => engine.block.setFill(owner, replacement)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );

    engine.block.setFillSolidColor(owner, blue);
    expect(engine.template.getVariable(variableId).currentValue).toEqual(blue);
    expect(engine.block.getFillSolidColor(first)).toEqual(blue);
  });

  it("prevalidates every propagated target capability", async () => {
    const { engine, first, second, variableId, firstBinding } = await setup();
    engine.template.setPropertyBindingDirection(firstBinding, "two-way");
    engine.block.setCapabilities(second, { styleEditable: false });
    engine.clearHistory();

    expect(() => engine.block.setStrokeColor(first, blue)).toThrow();
    expect(engine.template.getVariable(variableId).currentValue).toEqual(red);
    expect(engine.block.getStrokeColor(first)).toEqual(red);
    expect(engine.canUndo()).toBe(false);
  });
});
