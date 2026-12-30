// @vitest-environment happy-dom

import { colorToHex, EditxEngine } from "@editx/engine";
import { strFromU8, unzipSync } from "fflate";
import { expect, it, vi } from "vitest";
import { collectDesign, createDesignJson } from "./engine-format";
import { child, color } from "./format-model";
import { writePptx } from "./pptx-export";
import { hasShapeStroke, readShapeStroke } from "./pptx-stroke";

function line(paint: string, dash = "solid") {
  return new DOMParser().parseFromString(
    `<ln w="38100" cmpd="sng">${paint}<prstDash val="${dash}"/></ln>`,
    "application/xml",
  ).documentElement;
}

const paint = '<solidFill><srgbClr val="315984"/></solidFill>';
const solid = (node: Element | undefined) =>
  color(`#${child(child(node, "solidFill"), "srgbClr")?.getAttribute("val") ?? ""}`);

it("keeps an unfilled shape's solid outline editable and writes its color and width to PPTX", async () => {
  const warn = vi.fn();
  const stroke = readShapeStroke(line(paint), solid, warn);
  expect(warn).not.toHaveBeenCalled();
  const engine = new EditxEngine();
  try {
    const json = await createDesignJson(
      {
        warnings: [],
        pages: [
          {
            width: 120,
            height: 100,
            layers: [
              { kind: "ellipse", name: "Ring", x: 20, y: 10, width: 80, height: 60, stroke },
            ],
          },
        ],
      },
      "Stroke",
    );
    await engine.document.loadFromString(json);
    const { block } = engine;
    const id = block.getChildren(engine.scene.getPages()[0])[0];
    expect(block.isFillEnabled(id)).toBe(false);
    expect(block.isStrokeEnabled(id)).toBe(true);
    expect(colorToHex(block.getStrokeColor(id))).toBe("#315984");
    block.setStrokeWidth(id, 6);
    engine.undo();
    expect(block.getStrokeWidth(id)).toBe(4);
    const exported = collectDesign(engine, true);
    expect(exported.warnings).toEqual([]);
    const pptx = await writePptx(exported, "Stroke");
    const slide = strFromU8(
      unzipSync(new Uint8Array(await pptx.arrayBuffer()))["ppt/slides/slide1.xml"],
    );
    expect(slide).toContain(
      '</a:prstGeom><a:noFill/><a:ln w="38100"><a:solidFill><a:srgbClr val="315984"/>',
    );
  } finally {
    engine.dispose();
  }
});

it("reports dashed outlines without mistaking transparent lines for visible outlines", () => {
  const warn = vi.fn();
  expect(readShapeStroke(line(paint, "dash"), solid, warn)).toBeUndefined();
  expect(warn).toHaveBeenCalledOnce();
  expect(hasShapeStroke(line("<noFill/>"))).toBe(false);
  expect(
    hasShapeStroke(line('<solidFill><srgbClr val="000000"><alpha val="0"/></srgbClr></solidFill>')),
  ).toBe(false);
});
