import { EditxEngine } from "@editx/engine";
import { beforeEach, describe, expect, it } from "vitest";
import type { HostedShapePreset, HostedTextPreset } from "../config/hosted-preset.types";
import { insertHostedShapePreset } from "./insert-hosted-shape-preset";
import { insertHostedTextPreset } from "./insert-hosted-text-preset";

describe("hosted preset insertion", () => {
  let engine: EditxEngine;
  let page: number;

  beforeEach(async () => {
    engine = new EditxEngine();
    // 540 px short edge → scale 0.5 against the 1080 px reference.
    await engine.scene.create({ width: 800, height: 540 });
    engine.clearHistory();
    page = engine.scene.getCurrentPage()!;
  });

  it("inserts a plain block with the scaled size and the template default color", () => {
    const preset: HostedTextPreset = {
      origin: "hosted",
      id: "title",
      label: "Title",
      blocks: [{ text: "Title", fontSizeScale: 2, fontWeight: "bold" }],
    };
    const id = insertHostedTextPreset(engine, preset);

    expect(engine.block.findAllSelected()).toEqual([id]);
    expect(engine.block.getTextRuns(id)[0]?.style).toMatchObject({
      fontSize: 24,
      fontWeight: "bold",
      fill: "#111827",
    });
  });

  it("inserts a composition as one grouped, undoable selection", () => {
    const preset: HostedTextPreset = {
      origin: "hosted",
      id: "badge",
      label: "Badge",
      blocks: [
        {
          text: "SALE",
          fill: "#ffffff",
          runOverrides: [{ start: 0, end: 2, style: { fill: "#f00" } }],
        },
      ],
      composition: {
        elements: [
          {
            kind: "shape",
            layout: { x: 0.1, y: 0.1, width: 0.5, height: 0.2 },
            shape: { kind: "rect", cornerRadius: 20 },
            fill: { kind: "color", color: "#111827" },
            opacity: 0.5,
          },
          { kind: "text", block: 0, layout: { x: 0.15, y: 0.12, width: 0.4, height: 0.1 } },
        ],
      },
    };
    const groupId = insertHostedTextPreset(engine, preset);
    const [shapeId, textId] = engine.block.getChildren(groupId);

    expect(engine.block.findAllSelected()).toEqual([groupId]);
    expect(engine.block.getOpacity(shapeId!)).toBe(0.5);
    const shape = engine.block.getShape(shapeId!)!;
    expect(engine.block.getFloat(shape, "shape/rect/cornerRadius")).toBe(10);
    expect(engine.block.getTextRuns(textId!)[0]?.style.fill).toBe("#f00");

    engine.undo();
    expect(engine.block.getChildren(page)).toEqual([]);
  });

  it("inserts a centered shape preset sized from the page", () => {
    const preset: HostedShapePreset = {
      origin: "hosted",
      id: "star",
      label: "Star",
      shape: { kind: "star", points: 6 },
      fill: { kind: "color", color: "#22c55e" },
      sizeFraction: 0.5,
    };
    const id = insertHostedShapePreset(engine, preset);

    expect(engine.block.findAllSelected()).toEqual([id]);
    expect(engine.block.getSize(id)).toMatchObject({ width: 270, height: 270 });
    const shape = engine.block.getShape(id)!;
    expect(engine.block.getFloat(shape, "shape/star/points")).toBe(6);
  });
});
