import { describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import { EDITX_DOCUMENT_KIND, EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import type { TemplateVariableDefinition } from "./template-variable-types";

const metadata = {
  name: "Variables",
  description: "",
  tags: [],
  preview: null,
} as const;

function templateEngine(renderer = undefined as ReturnType<typeof createMockRenderer> | undefined) {
  const engine = new EditxEngine(renderer ? { renderer } : undefined);
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  engine.clearHistory();
  return engine;
}

const definitions = [
  { type: "text", key: "text", required: true, defaultValue: "" },
  {
    type: "rich-text",
    key: "rich",
    required: false,
    defaultValue: [{ text: "Hello", style: { fontFamily: "Inter" } }],
  },
  {
    type: "image",
    key: "image",
    required: false,
    defaultValue: { sourceId: "catalog", assetId: "one" },
  },
  { type: "color", key: "color", required: false, defaultValue: { r: 0, g: 1, b: 2, a: 0 } },
  { type: "number", key: "number", required: false, defaultValue: 0 },
  { type: "boolean", key: "boolean", required: false, defaultValue: false },
  {
    type: "enum",
    key: "enum",
    required: false,
    options: ["", "large"],
    defaultValue: "",
  },
] satisfies TemplateVariableDefinition[];

describe("TemplateAPI variables", () => {
  it("creates all seven types and preserves falsey defaults", () => {
    const engine = templateEngine();
    const ids = definitions.map((definition) => engine.template.createVariable(definition));

    expect(new Set(ids).size).toBe(7);
    expect(
      engine.template.listVariables().map(({ type, currentValue }) => [type, currentValue]),
    ).toEqual(definitions.map(({ type, defaultValue }) => [type, defaultValue]));
    expect(JSON.parse(engine.document.saveToString())).toMatchObject({
      kind: EDITX_TEMPLATE_KIND,
      schemaVersion: 9,
      imagePlaceholders: [],
      bindings: [],
      inlineTextBindings: [],
      propertyBindings: [],
      imageBindings: [],
      variables: engine.template.listVariables(),
    });
  });

  it("uses explicit null for missing values even when required", () => {
    const engine = templateEngine();
    const id = engine.template.createVariable({
      type: "text",
      key: "headline",
      required: true,
      defaultValue: null,
    });
    expect(engine.template.getVariable(id).currentValue).toBeNull();
    engine.template.setVariableValue(id, "");
    expect(engine.template.getVariable(id).currentValue).toBe("");
    engine.template.setVariableValue(id, null);
    expect(engine.template.getVariable(id).currentValue).toBeNull();
  });

  it("returns independent deeply frozen snapshots and clones writes", () => {
    const engine = templateEngine();
    const definition = {
      type: "rich-text",
      key: "body",
      required: false,
      defaultValue: [{ text: "Original", style: {} }],
    } satisfies TemplateVariableDefinition;
    const id = engine.template.createVariable(definition);
    definition.defaultValue[0].text = "mutated";

    const first = engine.template.getVariable(id);
    const second = engine.template.getVariable(id);
    expect(first).not.toBe(second);
    expect(first.defaultValue).toEqual([{ text: "Original", style: {} }]);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.defaultValue)).toBe(true);
    expect(Object.isFrozen(first.defaultValue?.[0].style)).toBe(true);
  });

  it("renames keys explicitly, preserves order and id, and leaves current value unchanged", () => {
    const engine = templateEngine();
    const first = engine.template.createVariable(definitions[0]);
    const second = engine.template.createVariable(definitions[4], 42);
    engine.template.updateVariable(second, {
      type: "number",
      key: "renamed",
      required: true,
      defaultValue: 7,
    });

    expect(engine.template.listVariables().map(({ id, key }) => [id, key])).toEqual([
      [first, "text"],
      [second, "renamed"],
    ]);
    expect(engine.template.getVariable(second).currentValue).toBe(42);
    expect(engine.template.getVariableByKey("number")).toBeNull();
    expect(engine.template.getVariableByKey("renamed")?.id).toBe(second);
  });

  it.each([
    [
      { type: "number", key: "bad", required: false, defaultValue: Number.NaN },
      ["definition", "defaultValue"],
    ],
    [
      { type: "enum", key: "bad", required: false, options: ["a", "a"], defaultValue: "a" },
      ["definition", "options", 1],
    ],
    [
      { type: "image", key: "bad", required: false, defaultValue: { sourceId: "", assetId: "a" } },
      ["definition", "defaultValue", "sourceId"],
    ],
  ])("validates atomically at the exact path", (definition, path) => {
    const engine = templateEngine();
    const before = engine.document.saveToString();
    expect(() => engine.template.createVariable(definition as never)).toThrowError(
      expect.objectContaining({
        issues: expect.arrayContaining([expect.objectContaining({ path })]),
      }),
    );
    expect(engine.document.saveToString()).toBe(before);
    expect(engine.canUndo()).toBe(false);
  });

  it("rejects immutable type changes, duplicate keys, missing ids, and ordinary documents", () => {
    const engine = templateEngine();
    const id = engine.template.createVariable(definitions[0]);
    engine.template.createVariable(definitions[4]);
    expect(() => engine.template.updateVariable(id, definitions[4])).toThrowError(
      expect.objectContaining({
        issues: expect.arrayContaining([expect.objectContaining({ path: ["definition", "type"] })]),
      }),
    );
    expect(() =>
      engine.template.updateVariable(id, { ...definitions[0], key: "number" }),
    ).toThrowError(expect.objectContaining({ issues: expect.any(Array) }));
    expect(() => engine.template.getVariable("missing")).toThrowError(
      expect.objectContaining({ code: "VARIABLE_NOT_FOUND" }),
    );
    expect(() =>
      engine.document.setProperties({ kind: EDITX_DOCUMENT_KIND, metadata: {} }),
    ).toThrowError(TypeError);
    expect(() => new EditxEngine().template.listVariables()).toThrowError(
      expect.objectContaining({ code: "NOT_A_TEMPLATE" }),
    );
  });

  it("uses document history/events without block lifecycle or rendering", () => {
    const renderer = createMockRenderer();
    const engine = templateEngine(renderer);
    const changes = vi.fn();
    const blocks = vi.fn();
    engine.document.onChanged(changes);
    engine.event.subscribe([], blocks);
    const id = engine.template.createVariable(definitions[5]);
    engine.template.setVariableValue(id, true);
    engine.undo();
    engine.redo();

    expect(changes.mock.calls.map(([event]) => event)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ origin: "edit", changedBlockIds: [], affectedPageIds: [] }),
        expect.objectContaining({ origin: "undo", changedBlockIds: [], affectedPageIds: [] }),
        expect.objectContaining({ origin: "redo", changedBlockIds: [], affectedPageIds: [] }),
      ]),
    );
    expect(engine.template.getVariable(id).currentValue).toBe(true);
    expect(blocks).not.toHaveBeenCalled();
    expect(renderer.renderFrame).not.toHaveBeenCalled();
  });

  it("removes variables undoably", () => {
    const engine = templateEngine();
    const id = engine.template.createVariable(definitions[0]);
    engine.clearHistory();
    engine.template.removeVariable(id);
    expect(engine.template.listVariables()).toEqual([]);
    engine.undo();
    expect(engine.template.getVariable(id).key).toBe("text");
  });
});
