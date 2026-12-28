import { EditxEngine } from "@editx/engine";
import { beforeEach, describe, expect, it } from "vitest";
import { shapePresetGroups } from "../config/shape-preset-catalog";
import { textPresetGroups } from "../config/text-preset-catalog";
import {
  insertAsset,
  insertShape,
  insertShapePreset,
  insertText,
  insertTextPreset,
} from "./insert-block";

describe("insert block actions", () => {
  let engine: EditxEngine;

  beforeEach(async () => {
    engine = new EditxEngine();
    await engine.scene.create({ width: 800, height: 600 });
    engine.clearHistory();
  });

  it.each([
    ["text", () => insertText(engine, "Heading", 64)],
    ["shape", () => insertShape(engine, "rect")],
    [
      "asset",
      () =>
        insertAsset(engine, "catalog", {
          id: "hero",
          label: "Hero",
          width: 1200,
          height: 800,
        }),
    ],
  ])("inserts and selects one undoable %s block", (_name, insert) => {
    const page = engine.scene.getCurrentPage()!;
    const id = insert();

    expect(engine.block.findAllSelected()).toEqual([id]);
    expect(engine.block.getChildren(page)).toContain(id);
    expect(engine.canUndo()).toBe(true);

    engine.undo();
    expect(engine.block.getChildren(page)).not.toContain(id);
    expect(engine.canUndo()).toBe(false);
  });

  it("persists a stable asset reference", () => {
    const id = insertAsset(engine, "catalog", { id: "hero", label: "Hero" });
    expect(engine.block.getImageSource(id)).toEqual({
      type: "asset",
      sourceId: "catalog",
      assetId: "hero",
    });
  });

  it("inserts a styled text preset as one undoable selection", () => {
    const preset = textPresetGroups[1]?.presets.find((candidate) => candidate.id === "highlight");
    if (!preset) throw new Error("Missing highlight preset.");
    const id = insertTextPreset(engine, preset);

    expect(engine.block.findAllSelected()).toEqual([id]);
    expect(engine.block.getTextRuns(id)[0]?.style.backgroundColor).toBe("#facc15");
    engine.undo();
    expect(engine.block.findAllSelected()).toEqual([]);
  });

  it("inserts a multi-block combination as one grouped undo step", () => {
    const preset = textPresetGroups[2]?.presets[0];
    if (!preset) throw new Error("Missing combination preset.");
    const groupId = insertTextPreset(engine, preset);

    expect(engine.block.findAllSelected()).toEqual([groupId]);
    expect(engine.block.getChildren(groupId)).toHaveLength(2);
    engine.undo();
    expect(engine.block.getChildren(engine.scene.getCurrentPage()!)).toEqual([]);
  });

  it("inserts a gradient shape and an abstract path shape", () => {
    const gradient = shapePresetGroups[2]?.presets[0];
    const abstract = shapePresetGroups[3]?.presets[1];
    if (!gradient || !abstract) throw new Error("Missing shape presets.");

    const gradientId = insertShapePreset(engine, gradient);
    expect(engine.block.getFillGradient(gradientId)?.stops).toHaveLength(2);
    engine.undo();

    const pathId = insertShapePreset(engine, abstract);
    expect(engine.block.hasShape(pathId)).toBe(true);
    expect(engine.block.findAllSelected()).toEqual([pathId]);
  });
});
