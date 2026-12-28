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
  return JSON.parse(engine.document.saveToString());
}

function asVersion(payload: Record<string, unknown>, version: number) {
  const legacy = structuredClone(payload);
  legacy.schemaVersion = version;
  const bindings = legacy.bindings as Array<Record<string, unknown>>;
  for (const binding of bindings) delete binding.direction;
  if (version < 6) delete legacy.imageBindings;
  if (version < 5) delete legacy.propertyBindings;
  if (version < 4) delete legacy.inlineTextBindings;
  if (version < 3) delete legacy.bindings;
  if (version < 2) delete legacy.variables;
  return legacy;
}

describe("template schema v7", () => {
  it("migrates v1-v6 and writes explicit one-way direction in v7", async () => {
    const payload = await templatePayload();
    for (let version = 1; version <= 6; version++) {
      const engine = new EditxEngine();
      await engine.document.loadFromString(JSON.stringify(asVersion(payload, version)));
      const saved = JSON.parse(engine.document.saveToString());
      expect(saved.schemaVersion).toBe(7);
      if (version >= 3) expect(saved.bindings[0].direction).toBe("one-way");
    }
  });

  it("requires a known explicit direction in v7", async () => {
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
  });
});
