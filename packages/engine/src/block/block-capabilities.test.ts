import { describe, expect, it, vi } from "vitest";
import { DestroyBlockCommand, SetPropertyCommand } from "../controller/commands";
import { DuplicateBlockCommand } from "../controller/commands/duplicate-block-command";
import { EditxEngine } from "../editx-engine";
import { BlockCapabilityError } from "./block-capabilities";

function setup() {
  const engine = new EditxEngine();
  const page = engine.block.create("page");
  const parent = engine.block.create("group");
  const child = engine.block.create("graphic");
  engine.block.appendChild(page, parent);
  engine.block.appendChild(parent, child);
  engine.clearHistory();
  return { engine, page, parent, child };
}

describe("block capabilities", () => {
  it("defaults every legacy block capability to true and writes false canonically", () => {
    const { engine, child } = setup();
    expect(engine.block.getCapabilities(child)).toEqual({
      selectable: true,
      movable: true,
      resizable: true,
      rotatable: true,
      deletable: true,
      duplicatable: true,
      textEditable: true,
      contentReplaceable: true,
      styleEditable: true,
    });

    engine.block.setCapabilities(child, { movable: false, selectable: true });
    expect(engine.block.getProperty(child, "capability/movable")).toBe(false);
    expect(engine.block.getProperty(child, "capability/selectable")).toBeUndefined();
  });

  it("inherits restrictions through parents and sub-block owners", () => {
    const { engine, parent, child } = setup();
    const shape = engine.block.createShape("rect");
    engine.block.setShape(child, shape);
    engine.block.setCapabilities(parent, { movable: false });
    engine.block.setCapabilities(child, { resizable: false });

    expect(engine.block.getEffectiveCapabilities(shape)).toMatchObject({
      movable: false,
      resizable: false,
    });

    expect(() => engine.block.setPosition(shape, 1, 2)).toThrowError(
      expect.objectContaining({ blockedBy: parent, capability: "movable" }),
    );
  });

  it("only scans for sub-block owners for resource blocks, including after undo", () => {
    const { engine, page, child } = setup();
    const effect = engine.block.createEffect("filter");
    engine.block.appendEffect(child, effect);
    engine.block.setCapabilities(page, { movable: false });
    const findOwner = vi.spyOn(engine._getBlockStore(), "findSubBlockOwner");

    expect(engine.block.getEffectiveCapabilities(child).movable).toBe(false);
    expect(findOwner).not.toHaveBeenCalled();
    expect(engine.block.getEffectiveCapabilities(effect).movable).toBe(false);
    expect(findOwner.mock.calls).toEqual([[effect]]);

    engine.undo();
    expect(engine.block.getEffectiveCapabilities(effect).movable).toBe(true);
  });

  it("sets a partial update in one undo step and restores absent keys exactly", () => {
    const { engine, child } = setup();
    engine.block.setCapabilities(child, { movable: false, resizable: false });
    expect(engine.canUndo()).toBe(true);
    engine.undo();
    expect(engine.block.findAllProperties(child)).not.toContain("capability/movable");
    expect(engine.block.findAllProperties(child)).not.toContain("capability/resizable");
    engine.redo();
    expect(engine.block.getCapabilities(child)).toMatchObject({
      movable: false,
      resizable: false,
    });
  });

  it("does not add history or state events for a no-op", () => {
    const { engine, child } = setup();
    const changed = vi.fn();
    engine.block.onStateChanged([child], changed);
    engine.block.setCapabilities(child, { movable: true });
    expect(engine.canUndo()).toBe(false);
    expect(changed).not.toHaveBeenCalled();
  });

  it("evicts selection when a target or ancestor becomes unselectable", () => {
    const { engine, parent, child } = setup();
    engine.block.select(child);
    engine.block.setCapabilities(parent, { selectable: false });
    expect(engine.block.findAllSelected()).toEqual([]);
    expect(() => engine.block.select(child)).toThrow(BlockCapabilityError);
    engine.block.setCapabilities(parent, { selectable: true });
    engine.block.select(child);
    engine.undo();
    expect(engine.block.findAllSelected()).toEqual([]);
  });

  it("rejects changed direct and command transforms without mutation or history", () => {
    const { engine, parent, child } = setup();
    engine.block.setCapabilities(parent, { movable: false });
    engine.clearHistory();
    const state = engine.block.getPosition(child);
    expect(() => engine.block.setPosition(child, 10, 20)).toThrowError(
      expect.objectContaining({
        code: "CAPABILITY_DISABLED",
        blockId: child,
        blockedBy: parent,
        capability: "movable",
      }),
    );
    expect(() =>
      engine.exec(
        new SetPropertyCommand(engine._getBlockStore(), child, "transform/position/x", 10),
      ),
    ).toThrow(BlockCapabilityError);
    expect(engine.block.getPosition(child)).toEqual(state);
    expect(engine.canUndo()).toBe(false);
  });

  it("allows unchanged transform axes while locked", () => {
    const { engine, child } = setup();
    engine.block.setPosition(child, 3, 4);
    engine.block.setCapabilities(child, { movable: false });
    expect(() => engine.block.setPosition(child, 3, 4)).not.toThrow();
  });

  it("preflights complete delete and duplicate trees including resources", () => {
    const { engine, parent, child } = setup();
    const effect = engine.block.createEffect("filter");
    engine.block.appendEffect(child, effect);
    engine.block.setCapabilities(effect, { deletable: false, duplicatable: false });
    engine.clearHistory();
    const store = engine._getBlockStore();

    expect(() => engine.exec(new DestroyBlockCommand(store, parent))).toThrowError(
      expect.objectContaining({ blockId: effect, capability: "deletable" }),
    );
    expect(() => engine.exec(new DuplicateBlockCommand(store, parent))).toThrowError(
      expect.objectContaining({ blockId: effect, capability: "duplicatable" }),
    );
    expect(engine.block.exists(parent)).toBe(true);
    expect(engine.block.getChildren(parent)).toEqual([child]);
    expect(engine.canUndo()).toBe(false);
  });

  it("retains capability properties when duplicating", () => {
    const { engine, child } = setup();
    engine.block.setCapabilities(child, { rotatable: false });
    const copy = engine.block.duplicate(child);
    expect(engine.block.getCapabilities(copy).rotatable).toBe(false);
  });

  it("round-trips capability properties through schema v1 serialization", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    const page = engine.scene.getCurrentPage()!;
    engine.block.setCapabilities(page, { selectable: false, duplicatable: false });
    const serialized = engine.document.saveToString();
    expect(JSON.parse(serialized).schemaVersion).toBe(1);

    const restored = new EditxEngine();
    await restored.document.loadFromString(serialized);
    expect(restored.block.getCapabilities(page)).toMatchObject({
      selectable: false,
      duplicatable: false,
      movable: true,
    });
  });

  it("applies subtree policy to page duplication and removal", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    const first = engine.scene.getCurrentPage()!;
    const second = engine.scene.addPage();
    const child = engine.block.create("text");
    engine.block.appendChild(second, child);
    engine.block.setCapabilities(child, { deletable: false, duplicatable: false });
    engine.clearHistory();

    expect(() => engine.scene.duplicatePage(second)).toThrowError(
      expect.objectContaining({ blockId: child, capability: "duplicatable" }),
    );
    expect(() => engine.scene.removePage(second)).toThrowError(
      expect.objectContaining({ blockId: child, capability: "deletable" }),
    );
    expect(engine.scene.getPages()).toEqual([first, second]);
    expect(engine.canUndo()).toBe(false);
  });
});
