import { EditxEngine } from "@editx/engine";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useBlockActions } from "./use-block-actions";

function setup() {
  const engine = new EditxEngine();
  const page = engine.block.create("page");
  const blockId = engine.block.create("graphic");
  engine.block.appendChild(page, blockId);
  const engineRef = { current: engine };
  const onDeselect = vi.fn();
  const hook = renderHook(() =>
    useBlockActions({ engineRef, engine, selectedBlockId: blockId, onDeselect }),
  );
  return { engine, page, blockId, onDeselect, ...hook };
}

describe("useBlockActions lock controls", () => {
  it("locks and unlocks the selected block as undoable capability changes", () => {
    const { engine, blockId, result } = setup();
    engine.clearHistory();

    act(() => {
      expect(result.current.toggleLock()).toBe(true);
    });

    expect(result.current.isLocked).toBe(true);
    expect(engine.block.getCapabilities(blockId)).toMatchObject({
      selectable: true,
      movable: false,
      resizable: false,
      rotatable: false,
      deletable: false,
      duplicatable: false,
    });
    expect(engine.canUndo()).toBe(true);

    act(() => {
      result.current.toggleLock();
    });
    expect(result.current.isLocked).toBe(false);
  });

  it("blocks keyboard-style actions without errors, deselection, or history", () => {
    const { engine, blockId, onDeselect, result } = setup();
    act(() => {
      result.current.toggleLock();
    });

    engine.clearHistory();

    expect(() => {
      expect(result.current.duplicate()).toBe(false);
      expect(result.current.deleteBlock()).toBe(false);
      expect(result.current.alignToPage("left")).toBe(false);
      expect(result.current.bringForward()).toBe(false);
    }).not.toThrow();
    expect(engine.block.exists(blockId)).toBe(true);
    expect(onDeselect).not.toHaveBeenCalled();
    expect(engine.canUndo()).toBe(false);
  });

  it("restores pre-existing restrictions when unlocking", () => {
    const { engine, blockId, result } = setup();
    act(() => engine.block.setCapabilities(blockId, { duplicatable: false }));

    act(() => {
      result.current.toggleLock();
    });
    act(() => result.current.toggleLock());

    expect(engine.block.getCapabilities(blockId)).toMatchObject({
      movable: true,
      deletable: true,
      duplicatable: false,
    });
  });

  it("does not partially duplicate a tree with a restricted descendant", () => {
    const { engine, blockId, page, result } = setup();
    const child = engine.block.create("graphic");
    engine.block.appendChild(blockId, child);
    engine.block.setCapabilities(child, { duplicatable: false });
    engine.clearHistory();

    expect(() => expect(result.current.duplicate()).toBe(false)).not.toThrow();
    expect(engine.block.getChildren(page)).toEqual([blockId]);
    expect(engine.canUndo()).toBe(false);
  });

  it("shows an inherited lock without allowing a child-level unlock", () => {
    const { engine, blockId, result } = setup();
    const sibling = engine.block.create("graphic");
    engine.block.appendChild(engine.block.getParent(blockId)!, sibling);
    const parent = engine.block.group([blockId, sibling]);
    act(() => {
      engine.block.setCapabilities(parent, {
        movable: false,
        resizable: false,
        rotatable: false,
        deletable: false,
        duplicatable: false,
      });
    });

    expect(result.current.isLocked).toBe(true);
    expect(result.current.isLocallyLocked).toBe(false);
  });
});
