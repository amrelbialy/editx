import { describe, expect, it } from "vitest";
import { TEXT_RUNS, type TextRun } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { normalizeStylePattern } from "./template-text-style-pattern";

const metadata = { name: "Patterns", description: "", tags: [], preview: null };
const red = { fill: "#ff0000" };
const blue = { fill: "#0000ff" };

async function patternedEngine(value: string | null = "Hello") {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const variableId = engine.template.createVariable({
    type: "text",
    key: "headline",
    required: false,
    defaultValue: value,
  });
  const blockId = engine.block.create("text");
  engine.block.setProperty(blockId, TEXT_RUNS, [
    { text: "AB", style: red },
    { text: "CDEF", style: blue },
  ]);
  engine.block.appendChild(engine.getActivePage()!, blockId);
  const bindingId = engine.template.createBinding({ variableId, blockId, property: "text" });
  engine.clearHistory();
  return { engine, variableId, blockId, bindingId };
}

function textAndFills(runs: TextRun[]) {
  return runs.map((run) => [run.text, run.style.fill]);
}

describe("template binding style patterns", () => {
  it("captures reduced UTF-16 weights and redistributes longer and shorter values", async () => {
    const { engine, variableId, blockId, bindingId } = await patternedEngine();
    expect(engine.template.getBinding(bindingId).stylePattern).toEqual([
      { weight: 1, style: red },
      { weight: 2, style: blue },
    ]);
    expect(textAndFills(engine.block.getTextRuns(blockId))).toEqual([
      ["He", red.fill],
      ["llo", blue.fill],
    ]);

    engine.template.setVariableValue(variableId, "12345678");
    expect(textAndFills(engine.block.getTextRuns(blockId))).toEqual([
      ["123", red.fill],
      ["45678", blue.fill],
    ]);
    engine.template.setVariableValue(variableId, "XY");
    expect(textAndFills(engine.block.getTextRuns(blockId))).toEqual([
      ["X", red.fill],
      ["Y", blue.fill],
    ]);
    engine.template.setVariableValue(variableId, "Z");
    expect(textAndFills(engine.block.getTextRuns(blockId))).toEqual([["Z", blue.fill]]);
  });

  it("retains its pattern through null and restores it for later text", async () => {
    const { engine, variableId, blockId, bindingId } = await patternedEngine();
    const pattern = engine.template.getBinding(bindingId).stylePattern;

    engine.template.setVariableValue(variableId, null);
    expect(engine.block.getTextRuns(blockId)).toEqual([]);
    expect(engine.template.getBinding(bindingId).stylePattern).toEqual(pattern);
    engine.template.setVariableValue(variableId, "ABCDEF");
    expect(textAndFills(engine.block.getTextRuns(blockId))).toEqual([
      ["AB", red.fill],
      ["CDEF", blue.fill],
    ]);
  });

  it("uses the default pattern when the authored target has no non-empty runs", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
    const variableId = engine.template.createVariable({
      type: "text",
      key: "empty",
      required: false,
      defaultValue: "Text",
    });
    const blockId = engine.block.create("text");
    engine.block.setProperty(blockId, TEXT_RUNS, []);
    engine.block.appendChild(engine.getActivePage()!, blockId);
    const bindingId = engine.template.createBinding({ variableId, blockId, property: "text" });

    expect(engine.template.getBinding(bindingId).stylePattern).toEqual([{ weight: 1, style: {} }]);
    expect(engine.block.getTextRuns(blockId)).toEqual([{ text: "Text", style: {} }]);
  });

  it("persists generic and editing-session style writes atomically through updates", async () => {
    const { engine, variableId, blockId, bindingId } = await patternedEngine();
    const beforePattern = engine.template.getBinding(bindingId).stylePattern;
    const styledRuns = [
      { text: "H", style: { fill: "#00ff00" } },
      { text: "e", style: red },
      { text: "llo", style: blue },
    ];

    engine.block.setProperty(blockId, TEXT_RUNS, styledRuns);
    expect(engine.template.getBinding(bindingId).stylePattern.map(({ weight }) => weight)).toEqual([
      1, 1, 3,
    ]);
    engine.undo();
    expect(engine.template.getBinding(bindingId).stylePattern).toEqual(beforePattern);
    expect(textAndFills(engine.block.getTextRuns(blockId))).toEqual([
      ["He", red.fill],
      ["llo", blue.fill],
    ]);
    engine.redo();
    expect(engine.block.getTextRuns(blockId)).toEqual(styledRuns);

    const session = engine.block.beginTextEditing(blockId);
    session.setTextStyle(1, 2, { fill: "#ffff00" });
    engine.template.setVariableValue(variableId, "1234567890");
    expect(textAndFills(engine.block.getTextRuns(blockId))).toEqual([
      ["12", "#00ff00"],
      ["34", "#ffff00"],
      ["567890", blue.fill],
    ]);
  });

  it("deep-freezes snapshots and archive round-trips normalized patterns", async () => {
    const { engine, bindingId } = await patternedEngine();
    const snapshot = engine.template.getBinding(bindingId);
    expect(Object.isFrozen(snapshot.stylePattern)).toBe(true);
    expect(Object.isFrozen(snapshot.stylePattern[0])).toBe(true);
    expect(Object.isFrozen(snapshot.stylePattern[0].style)).toBe(true);

    const restored = new EditxEngine();
    await restored.document.loadFromArchive(engine.document.saveToArchive());
    expect(restored.template.getBinding(bindingId)).toEqual(snapshot);
  });

  it("deep-copies style patterns when duplicating bound targets", async () => {
    const { engine, blockId } = await patternedEngine();
    const copyId = engine.block.duplicate(blockId);
    const copiedPattern = engine.template.getBindingForBlock(copyId)!.stylePattern;

    engine.block.setTextColor(blockId, 0, 1, "#00ff00");
    expect(engine.template.getBindingForBlock(copyId)!.stylePattern).toEqual(copiedPattern);
    expect(engine.template.getBindingForBlock(blockId)!.stylePattern).not.toEqual(copiedPattern);
  });

  it("derives missing legacy patterns and rejects malformed persisted patterns precisely", async () => {
    const { engine, variableId, blockId, bindingId } = await patternedEngine();
    const legacy = JSON.parse(engine.document.saveToString());
    delete legacy.bindings[0].stylePattern;
    const restored = new EditxEngine();
    await restored.document.loadFromString(JSON.stringify(legacy));
    expect(restored.template.getBinding(bindingId).stylePattern).toEqual([
      { weight: 2, style: red },
      { weight: 3, style: blue },
    ]);

    const nonCanonical = JSON.parse(engine.document.saveToString());
    nonCanonical.bindings[0].stylePattern = [
      { weight: 2, style: red },
      { weight: 4, style: red },
      { weight: 6, style: blue },
    ];
    await restored.document.loadFromString(JSON.stringify(nonCanonical));
    expect(restored.template.getBinding(bindingId).stylePattern).toEqual([
      { weight: 1, style: red },
      { weight: 1, style: blue },
    ]);
    restored.template.setVariableValue(variableId, "Z");
    expect(textAndFills(restored.block.getTextRuns(blockId))).toEqual([["Z", red.fill]]);

    const invalid = JSON.parse(engine.document.saveToString());
    invalid.bindings[0].stylePattern[0].weight = 0;
    await expect(restored.document.loadFromString(JSON.stringify(invalid))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["bindings", 0, "stylePattern", 0, "weight"] }),
      ]),
    });
  });

  it("rejects unsafe total weights and guards merged normalization overflow", async () => {
    const { engine } = await patternedEngine();
    const invalid = JSON.parse(engine.document.saveToString());
    invalid.bindings[0].stylePattern = [
      { weight: Number.MAX_SAFE_INTEGER, style: red },
      { weight: 1, style: blue },
    ];

    await expect(engine.document.loadFromString(JSON.stringify(invalid))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["bindings", 0, "stylePattern"] }),
      ]),
    });
    expect(() =>
      normalizeStylePattern([
        { weight: Number.MAX_SAFE_INTEGER, style: red },
        { weight: 1, style: red },
        { weight: 1, style: blue },
      ]),
    ).toThrowError(RangeError);
  });
});
