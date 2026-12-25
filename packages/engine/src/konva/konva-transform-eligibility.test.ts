import { describe, expect, it } from "vitest";
import type { BlockCapabilities } from "../block/block-capabilities";
import { createBlockData } from "../block/block-store-crud";
import { canResizeSelection } from "./konva-transform-eligibility";

const allAllowed: BlockCapabilities = {
  selectable: true,
  movable: true,
  resizable: true,
  rotatable: true,
  deletable: true,
  duplicatable: true,
};

describe("canResizeSelection", () => {
  it("hides group resize affordances when a descendant is locked", () => {
    const group = createBlockData(1, "group", "group", "group", {});
    const child = createBlockData(2, "graphic", "graphic", "child", {});
    group.children.push(child.id);
    const blocks = new Map([
      [group.id, group],
      [child.id, child],
    ]);

    expect(
      canResizeSelection(
        [group.id],
        (id) => blocks.get(id),
        (id) => ({ ...allAllowed, movable: id !== child.id }),
      ),
    ).toBe(false);
  });

  it("allows group resize when all descendants can move and resize", () => {
    const group = createBlockData(1, "group", "group", "group", {});
    const child = createBlockData(2, "graphic", "graphic", "child", {});
    group.children.push(child.id);

    expect(
      canResizeSelection(
        [group.id],
        (id) => (id === group.id ? group : child),
        () => allAllowed,
      ),
    ).toBe(true);
  });
});
