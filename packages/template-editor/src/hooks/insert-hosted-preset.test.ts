import { EditxEngine } from "@editx/engine";
import { beforeEach, describe, expect, it } from "vitest";
import type { HostedShapePreset, HostedSimpleTextPreset } from "../config/hosted-preset.types";
import { insertHostedShapePreset } from "./insert-hosted-shape-preset";
import { insertHostedSimpleTextPreset } from "./insert-hosted-simple-text-preset";

describe("hosted preset insertion", () => {
  let engine: EditxEngine;

  beforeEach(async () => {
    engine = new EditxEngine();
    // 540 px short edge → scale 0.5 against the 1080 px reference.
    await engine.scene.create({ width: 800, height: 540 });
    engine.clearHistory();
  });

  it("inserts a simple hosted text preset as a regular editable text block", () => {
    const preset: HostedSimpleTextPreset = {
      origin: "hosted",
      id: "title",
      label: "Title",
      blocks: [
        {
          text: "Title",
          x: 0.2,
          y: 0.4,
          width: 0.6,
          height: 0.16,
          fontSizeScale: 3.75,
          fontWeight: "bold",
        },
      ],
    };
    const id = insertHostedSimpleTextPreset(engine, preset);

    expect(engine.block.findAllSelected()).toEqual([id]);
    expect(engine.block.getTextRuns(id)[0]?.text).toBe("Title");
    expect(engine.block.getTextRuns(id)[0]?.style).toMatchObject({
      fontSize: 45,
      fontWeight: "bold",
      fill: "#111827",
    });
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
