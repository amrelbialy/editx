import { describe, expect, it } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Migration", description: "", tags: [], preview: null };

describe("template variable persistence", () => {
  it("migrates template v1 to empty v4 while ordinary documents remain v1", async () => {
    const source = new EditxEngine();
    const ordinary = JSON.parse(source.document.saveToString());
    const legacy = {
      ...ordinary,
      kind: EDITX_TEMPLATE_KIND,
      metadata,
    };
    const target = new EditxEngine();
    await target.document.loadFromString(JSON.stringify(legacy));

    expect(target.template.listVariables()).toEqual([]);
    expect(JSON.parse(target.document.saveToString())).toMatchObject({
      kind: EDITX_TEMPLATE_KIND,
      schemaVersion: 6,
      variables: [],
      bindings: [],
      inlineTextBindings: [],
      propertyBindings: [],
      imageBindings: [],
    });
    expect(ordinary.schemaVersion).toBe(1);
  });

  it("rejects invalid v2 variables before replacement with envelope paths", async () => {
    const engine = new EditxEngine();
    const before = engine.document.saveToString();
    const payload = {
      ...JSON.parse(before),
      kind: EDITX_TEMPLATE_KIND,
      schemaVersion: 2,
      metadata,
      variables: [
        {
          id: "one",
          key: "choice",
          type: "enum",
          required: false,
          options: ["a"],
          defaultValue: "a",
          currentValue: "missing",
        },
      ],
    };

    await expect(engine.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["variables", 0, "currentValue"] }),
      ]),
    });
    expect(engine.document.saveToString()).toBe(before);
  });

  it("preserves mixed patch order and net-zero redo", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
    const id = engine.template.createVariable({
      type: "text",
      key: "name",
      required: false,
      defaultValue: "A",
    });
    engine.clearHistory();
    const page = engine.getActivePage()!;

    engine.beginBatch();
    engine.template.setVariableValue(id, "B");
    engine.block.setName(page, "mixed");
    engine.template.setVariableValue(id, "C");
    engine.endBatch();
    engine.undo();
    expect(engine.template.getVariable(id).currentValue).toBe("A");
    engine.redo();
    expect(engine.template.getVariable(id).currentValue).toBe("C");
    expect(engine.block.getName(page)).toBe("mixed");

    engine.undo();
    engine.beginBatch();
    engine.template.setVariableValue(id, "temporary");
    engine.template.setVariableValue(id, "A");
    engine.endBatch();
    expect(engine.canRedo()).toBe(true);
  });
});
