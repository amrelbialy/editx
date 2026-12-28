import { describe, expect, it } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Migration", description: "", tags: [], preview: null };

async function templatePayload() {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const variableId = engine.template.createVariable({
    type: "text",
    key: "text",
    required: false,
    defaultValue: "value",
  });
  const blockId = engine.block.create("text");
  engine.block.appendChild(engine.getActivePage()!, blockId);
  engine.template.createBinding({ variableId, blockId, property: "text" });
  const colorId = engine.template.createVariable({
    type: "color",
    key: "color",
    required: false,
    defaultValue: { r: 1, g: 1, b: 1, a: 1 },
  });
  engine.template.createPropertyBinding({
    variableId: colorId,
    blockId: engine.getActivePage()!,
    property: "fillColor",
  });
  const imageId = engine.template.createVariable({
    type: "image",
    key: "image",
    required: false,
    defaultValue: null,
  });
  const imageBlock = engine.block.create("image");
  engine.block.appendChild(engine.getActivePage()!, imageBlock);
  await engine.template.createImageBinding({
    variableId: imageId,
    blockId: imageBlock,
    property: "imageSource",
  });
  return JSON.parse(engine.document.saveToString());
}

function asVersion(payload: Record<string, unknown>, version: number) {
  const legacy = structuredClone(payload);
  legacy.schemaVersion = version;
  const bindings = legacy.bindings as Array<Record<string, unknown>>;
  for (const binding of bindings) delete binding.direction;
  for (const binding of legacy.propertyBindings as Array<Record<string, unknown>>)
    delete binding.direction;
  for (const binding of legacy.imageBindings as Array<Record<string, unknown>>)
    delete binding.direction;
  if (version < 6) delete legacy.imageBindings;
  if (version < 5) delete legacy.propertyBindings;
  if (version < 4) delete legacy.inlineTextBindings;
  if (version < 3) delete legacy.bindings;
  if (version < 2) delete legacy.variables;
  return legacy;
}

describe("template schema v9", () => {
  it("migrates v1-v7 and writes explicit one-way direction in v9", async () => {
    const payload = await templatePayload();
    for (let version = 1; version <= 7; version++) {
      const engine = new EditxEngine();
      await engine.document.loadFromString(JSON.stringify(asVersion(payload, version)));
      const saved = JSON.parse(engine.document.saveToString());
      expect(saved.schemaVersion).toBe(9);
      expect(saved.imagePlaceholders).toEqual([]);
      if (version >= 3) expect(saved.bindings[0].direction).toBe("one-way");
      if (version >= 5) expect(saved.propertyBindings[0].direction).toBe("one-way");
      if (version >= 6) expect(saved.imageBindings[0].direction).toBe("one-way");
    }
  });

  it("requires a known explicit direction in v8", async () => {
    const payload = await templatePayload();
    delete payload.bindings[0].direction;
    const engine = new EditxEngine();
    await expect(engine.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["bindings", 0, "direction"] }),
      ]),
    });

    payload.bindings[0].direction = "sideways";
    await expect(engine.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["bindings", 0, "direction"] }),
      ]),
    });

    payload.bindings[0].direction = "one-way";
    delete payload.propertyBindings[0].direction;
    await expect(engine.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["propertyBindings", 0, "direction"] }),
      ]),
    });

    payload.propertyBindings[0].direction = "one-way";
    delete payload.imageBindings[0].direction;
    await expect(engine.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["imageBindings", 0, "direction"] }),
      ]),
    });
  });
});
