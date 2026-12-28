import { describe, expect, it } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Persistence", description: "", tags: [], preview: null };
const red = { r: 1, g: 0, b: 0, a: 1 };
const blue = { r: 0, g: 0, b: 1, a: 1 };

async function setup() {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const page = engine.getActivePage()!;
  const graphic = engine.block.create("graphic");
  engine.block.setFill(graphic, engine.block.createFill("color"));
  engine.block.setFillSolidColor(graphic, red);
  engine.block.appendChild(page, graphic);
  const variableId = engine.template.createVariable({
    type: "color",
    key: "brand",
    required: false,
    defaultValue: blue,
  });
  const bindingId = engine.template.createPropertyBinding({
    variableId,
    blockId: graphic,
    property: "fillColor",
  });
  return { engine, page, graphic, variableId, bindingId };
}

describe("property binding persistence and lifecycle", () => {
  it("duplicates with fresh ids and captured authored values, then cascades deletion", async () => {
    const { engine, graphic, variableId, bindingId } = await setup();
    engine.clearHistory();
    const copy = engine.block.duplicate(graphic);
    const copied = engine.template.getPropertyBindingForTarget(copy, "fillColor")!;
    expect(copied).toMatchObject({ variableId, authoredValue: red });
    expect(copied.id).not.toBe(bindingId);
    engine.undo();
    expect(engine.template.getPropertyBindingForTarget(copy, "fillColor")).toBeNull();
    engine.redo();
    expect(engine.template.getPropertyBindingForTarget(copy, "fillColor")?.id).toBe(copied.id);

    engine.clearHistory();
    engine.block.destroy(graphic);
    expect(engine.template.listPropertyBindings().map(({ id }) => id)).not.toContain(bindingId);
  });

  it("removes property bindings when their variable is removed and supports explicit removal", async () => {
    const { engine, variableId, bindingId } = await setup();
    engine.template.removePropertyBinding(bindingId);
    expect(engine.template.listPropertyBindings()).toEqual([]);
    engine.undo();
    expect(engine.template.getPropertyBinding(bindingId).variableId).toBe(variableId);
    engine.template.removeVariable(variableId);
    expect(engine.template.listPropertyBindings()).toEqual([]);
  });

  it("migrates template schemas v1-v4 with empty property bindings", async () => {
    const { engine } = await setup();
    const latest = JSON.parse(engine.document.saveToString());
    for (const version of [1, 2, 3, 4]) {
      const legacy = structuredClone(latest);
      legacy.schemaVersion = version;
      delete legacy.propertyBindings;
      if (version < 4) delete legacy.inlineTextBindings;
      if (version < 3) delete legacy.bindings;
      if (version < 2) delete legacy.variables;
      const restored = new EditxEngine();
      await restored.document.loadFromString(JSON.stringify(legacy));
      expect(restored.template.listPropertyBindings()).toEqual([]);
      expect(JSON.parse(restored.document.saveToString())).toMatchObject({
        schemaVersion: 9,
        imagePlaceholders: [],
        propertyBindings: [],
        imageBindings: [],
      });
    }
  });

  it("round-trips v5 through native JSON and both archive APIs", async () => {
    const { engine } = await setup();
    const json = engine.document.saveToString();
    expect(JSON.parse(json)).toMatchObject({ schemaVersion: 9 });

    const jsonRestored = new EditxEngine();
    await jsonRestored.document.loadFromString(json);
    expect(jsonRestored.template.listPropertyBindings()).toEqual(
      engine.template.listPropertyBindings(),
    );

    const archiveRestored = new EditxEngine();
    await archiveRestored.document.loadFromArchive(engine.document.saveToArchive());
    expect(archiveRestored.document.saveToString()).toBe(json);

    const portable = await engine.document.saveToPortableArchive();
    const portableRestored = new EditxEngine();
    await portableRestored.document.loadFromArchive(portable.bytes);
    expect(portableRestored.template.listPropertyBindings()).toEqual(
      engine.template.listPropertyBindings(),
    );
  });

  it("rejects persisted bindings that alias one physical color fill", async () => {
    const { engine, page, graphic } = await setup();
    const fill = engine.block.getFill(graphic)!;
    const second = engine.block.create("graphic");
    engine.block.setFill(second, fill);
    engine.block.appendChild(page, second);
    const payload = JSON.parse(engine.document.saveToString());
    payload.propertyBindings.push({
      ...payload.propertyBindings[0],
      id: "shared-target",
      blockId: second,
    });

    await expect(
      new EditxEngine().document.loadFromString(JSON.stringify(payload)),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["propertyBindings", 1, "property"] }),
      ]),
    });
  });

  type Payload = {
    propertyBindings: Array<Record<string, unknown>>;
    variables: Array<Record<string, unknown>>;
    scene: {
      blocks: Array<{
        id: number;
        fillId: number | null;
        properties: Record<string, unknown>;
      }>;
    };
  };

  it.each([
    [
      "dangling variable",
      (payload: Payload) => (payload.propertyBindings[0].variableId = "missing"),
    ],
    ["bad property", (payload: Payload) => (payload.propertyBindings[0].property = "fontSize")],
    ["bad target", (payload: Payload) => (payload.propertyBindings[0].blockId = 999_999)],
    [
      "duplicate target",
      (payload: Payload) =>
        payload.propertyBindings.push({ ...payload.propertyBindings[0], id: "other-binding" }),
    ],
    [
      "inconsistent materialization",
      (payload: Payload) => {
        const graphic = payload.propertyBindings[0].blockId as number;
        const fill = payload.scene.blocks.find((block) => block.id === graphic)!.fillId;
        payload.scene.blocks.find((block) => block.id === fill)!.properties["fill/color/value"] =
          red;
      },
    ],
    [
      "out of range authored value",
      (payload: Payload) => {
        payload.propertyBindings[0].property = "opacity";
        payload.propertyBindings[0].authoredValue = 2;
        payload.propertyBindings[0].variableId = "number";
        payload.variables.push({
          id: "number",
          type: "number",
          key: "number",
          required: false,
          defaultValue: null,
          currentValue: null,
        });
      },
    ],
  ])("rejects invalid v5 %s", async (_name, mutate) => {
    const { engine } = await setup();
    const payload = JSON.parse(engine.document.saveToString());
    mutate(payload);
    const target = new EditxEngine();
    await expect(target.document.loadFromString(JSON.stringify(payload))).rejects.toThrow();
  });
});
