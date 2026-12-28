import { EDITX_TEMPLATE_KIND, EditxEngine } from "@editx/engine";
import { beforeEach, describe, expect, it } from "vitest";
import { createDefinition, formatVariableValue, parseVariableValue } from "./variable-value";

describe("variable value helpers", () => {
  let engine: EditxEngine;

  beforeEach(async () => {
    engine = new EditxEngine();
    await engine.scene.create({ width: 100, height: 100 });
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Test", description: "", tags: [], preview: null },
    });
  });

  it("creates every supported variable type and formats current values", () => {
    const definitions = [
      createDefinition("text", "title", true),
      createDefinition("rich-text", "copy", false),
      createDefinition("image", "photo", false),
      createDefinition("color", "brand", false),
      createDefinition("number", "price", false),
      createDefinition("boolean", "enabled", false),
      createDefinition("enum", "size", false, ["small", "large"]),
    ];
    for (const definition of definitions) engine.template.createVariable(definition);

    expect(engine.template.listVariables().map((variable) => variable.type)).toEqual([
      "text",
      "rich-text",
      "image",
      "color",
      "number",
      "boolean",
      "enum",
    ]);
  });

  it("parses preview editor values by variable type", () => {
    const id = engine.template.createVariable(createDefinition("image", "photo", false));
    const variable = engine.template.getVariable(id);

    expect(parseVariableValue(variable, "media:hero")).toEqual({
      sourceId: "media",
      assetId: "hero",
    });
    expect(
      formatVariableValue({ ...variable, currentValue: { sourceId: "media", assetId: "hero" } }),
    ).toBe("media:hero");
    expect(() => parseVariableValue(variable, "invalid")).toThrow("sourceId:assetId");
  });
});
