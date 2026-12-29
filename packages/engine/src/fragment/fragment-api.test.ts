import { describe, expect, it } from "vitest";
import type { TextRun } from "../block/block.types";
import {
  EDITX_FRAGMENT_FILE_EXTENSION,
  EDITX_FRAGMENT_KIND,
  EDITX_FRAGMENT_SCHEMA_VERSION,
  EditxEngine,
  STROKE_WIDTH,
  TEXT_RUNS,
} from "../index";

async function createPage(engine: EditxEngine): Promise<number> {
  await engine.scene.create({ width: 800, height: 600 });
  return engine.scene.getCurrentPage() as number;
}

describe("FragmentAPI", () => {
  it("creates versioned JSON from a closed native block graph", async () => {
    const engine = new EditxEngine();
    const page = await createPage(engine);
    const group = engine.block.create("group");
    engine.block.setPosition(group, 10, 20);
    engine.block.appendChild(page, group);
    const shape = engine.block.addShape(group, "rect", "color", 5, 6, 40, 30);
    const text = engine.block.addText(group, 8, 9, 100, 20, "Hello");

    const fragment = engine.fragment.create([group], {
      referenceFrame: { width: 200, height: 100 },
    });

    expect(fragment).toMatchObject({
      kind: EDITX_FRAGMENT_KIND,
      schemaVersion: EDITX_FRAGMENT_SCHEMA_VERSION,
      referenceFrame: { width: 200, height: 100 },
      rootIds: [group],
    });
    expect(EDITX_FRAGMENT_FILE_EXTENSION).toBe(".editx-fragment.json");
    expect(fragment.blocks.map((block) => block.id)).toEqual(
      expect.arrayContaining([
        group,
        shape,
        text,
        engine.block.getShape(shape),
        engine.block.getFill(shape),
      ]),
    );
    expect(fragment.blocks.find((block) => block.id === group)?.parentId).toBeNull();
    expect(engine.fragment.parse(JSON.stringify(fragment))).toEqual(fragment);
  });

  it("inserts with fresh IDs, axis scaling, root offset, and shorter-edge styles", async () => {
    const engine = new EditxEngine();
    const page = await createPage(engine);
    const group = engine.block.create("group");
    engine.block.setPosition(group, 10, 20);
    engine.block.setSize(group, 100, 50);
    engine.block.appendChild(page, group);
    const shape = engine.block.addShape(group, "rect", "color", 5, 6, 40, 30);
    engine.block.setFloat(shape, STROKE_WIDTH, 4);
    const text = engine.block.addText(group, 8, 9, 100, 20, "Hello", {
      style: { fontSize: 10, letterSpacing: 2 },
    });
    const fragment = engine.fragment.create([group], {
      referenceFrame: { width: 200, height: 100 },
    });

    const result = engine.fragment.insert(fragment, {
      target: { parentId: page, frame: { x: 100, y: 200, width: 400, height: 300 } },
    });
    const copyGroup = result.rootIds[0];
    const copyShape = result.idMap.get(shape) as number;
    const copyText = result.idMap.get(text) as number;

    expect(copyGroup).not.toBe(group);
    expect(engine.block.getPosition(copyGroup)).toEqual({ x: 120, y: 260 });
    expect(engine.block.getSize(copyGroup)).toEqual({ width: 200, height: 150 });
    expect(engine.block.getPosition(copyShape)).toEqual({ x: 10, y: 18 });
    expect(engine.block.getSize(copyShape)).toEqual({ width: 80, height: 90 });
    expect(engine.block.getFloat(copyShape, STROKE_WIDTH)).toBe(12);
    const runs = engine.block.getProperty(copyText, TEXT_RUNS) as TextRun[];
    expect(runs[0].style).toMatchObject({ fontSize: 30, letterSpacing: 6 });
    expect(engine.block.getShape(copyShape)).toBe(result.idMap.get(engine.block.getShape(shape)!));
  });

  it("inserts all roots as one undoable command", async () => {
    const engine = new EditxEngine();
    const page = await createPage(engine);
    const first = engine.block.addText(page, 0, 0, 40, 20, "One");
    const second = engine.block.addShape(page, "ellipse", "color", 50, 0, 20, 20);
    const fragment = engine.fragment.create([first, second], {
      referenceFrame: { width: 100, height: 100 },
    });
    engine.clearHistory();

    const inserted = engine.fragment.insert(fragment, {
      target: { parentId: page, frame: { x: 0, y: 0, width: 100, height: 100 } },
    });
    expect(inserted.rootIds.every((id) => engine.block.exists(id))).toBe(true);

    engine.undo();
    expect(inserted.rootIds.every((id) => !engine.block.exists(id))).toBe(true);
    engine.redo();
    expect(inserted.rootIds.every((id) => engine.block.exists(id))).toBe(true);
  });

  it("rejects malformed, open, cyclic, page, and non-finite fragments", () => {
    const engine = new EditxEngine();
    const block = {
      id: 1,
      type: "group",
      kind: "",
      name: "group",
      parentId: null,
      children: [] as number[],
      effectIds: [],
      shapeId: null,
      fillId: null,
      properties: {},
    };
    const base = {
      kind: EDITX_FRAGMENT_KIND,
      schemaVersion: 1,
      referenceFrame: { width: 100, height: 100 },
      rootIds: [1],
      blocks: [block],
    };

    expect(() =>
      engine.fragment.parse({ ...base, blocks: [{ ...block, children: [2] }] }),
    ).toThrow();
    expect(() =>
      engine.fragment.parse({ ...base, blocks: [{ ...block, children: [1] }] }),
    ).toThrow();
    expect(() =>
      engine.fragment.parse({ ...base, blocks: [{ ...block, type: "page" }] }),
    ).toThrow();
    expect(() =>
      engine.fragment.parse({ ...base, referenceFrame: { width: Number.NaN, height: 1 } }),
    ).toThrow();
    expect(() =>
      engine.fragment.parse({ ...base, blocks: [{ ...block, properties: { x: { bad: 1 } } }] }),
    ).toThrow();
  });

  it("validates the target before mutating the document", async () => {
    const engine = new EditxEngine();
    const page = await createPage(engine);
    const text = engine.block.addText(page, 0, 0, 40, 20, "One");
    const fragment = engine.fragment.create([text], {
      referenceFrame: { width: 100, height: 100 },
    });
    const before = engine.block.getChildren(page);

    expect(() =>
      engine.fragment.insert(fragment, {
        target: {
          parentId: page,
          frame: { x: 0, y: 0, width: 0, height: 100 },
        },
      }),
    ).toThrow();
    expect(engine.block.getChildren(page)).toEqual(before);
  });
});
