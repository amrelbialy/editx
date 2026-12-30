// @vitest-environment happy-dom

import { EditxEngine } from "@editx/engine";
import { expect, it } from "vitest";
import { collectDesign, createDesignJson } from "./engine-format";
import { readSvgDocument, validateSvgRasterTree } from "./svg-document";
import { readSvg, writeSvg } from "./svg-format";

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 300 200">${body}</svg>`;

it("imports nested SVG groups in stacking order with transformed, editable children", async () => {
  const design = readSvg(
    svg(`
    <g id="Outer" fill="#abc" transform="translate(20 30) scale(2)">
      <rect id="Card" x="10" y="20" width="10" height="15"/>
      <g id="Inner" transform="rotate(90 10 20)">
        <rect id="Badge" x="10" y="20" width="5" height="10"/>
      </g>
    </g>
    <rect id="Overlay" width="20" height="20"/>
  `),
  );
  expect(design.warnings).toEqual([]);
  expect(design.pages[0].layers[0]).toMatchObject({
    x: 30,
    y: 50,
    width: 20,
    height: 30,
    fill: "#aabbcc",
  });
  expect(design.pages[0].layers[1]).toMatchObject({
    x: 15,
    y: 45,
    rotation: 90,
    width: 10,
    height: 20,
  });
  const engine = new EditxEngine();
  try {
    await engine.document.loadFromString(await createDesignJson(design, "Grouped SVG"));
    const { block } = engine;
    const [outer, overlay] = block.getChildren(engine.scene.getPages()[0]);
    expect([block.getName(outer), block.getName(overlay)]).toEqual(["Outer", "Overlay"]);
    const [card, inner] = block.getChildren(outer);
    expect([block.getName(card), block.getName(inner)]).toEqual(["Card", "Inner"]);
    const [badge] = block.getChildren(inner);
    expect(block.getName(badge)).toBe("Badge");
    expect(block.getRotation(badge)).toBe(90);
    const exported = collectDesign(engine, true);
    const reopened = readSvg(await writeSvg(exported.pages[0], exported.warnings));
    expect(reopened.pages[0].layers.find((layer) => layer.groups?.length === 2)).toMatchObject({
      x: expect.closeTo(15),
      y: expect.closeTo(45),
      groups: [{ name: "Outer" }, { name: "Inner" }],
    });
  } finally {
    engine.dispose();
  }
});

it("retains supported gradient stops and styled text runs through native serialization", async () => {
  const design = readSvg(
    svg(`
    <defs><linearGradient id="gradient" x2="0" y2="100%">
      <stop offset="0%" stop-color="#ff0"/><stop offset="100%" stop-color="#842"/>
    </linearGradient></defs>
    <rect width="60" height="100" fill="url(#gradient)"/>
    <text x="30" y="80" fill="#135">Hello <tspan font-weight="bold" fill="#842">SVG</tspan>!</text>
  `),
  );
  expect(design.warnings).toEqual([]);
  const engine = new EditxEngine();
  try {
    await engine.document.loadFromString(await createDesignJson(design, "Styled SVG"));
    const [shape, text] = engine.block.getChildren(engine.scene.getPages()[0]);
    expect(engine.block.getFillGradient(shape)).toEqual({
      angle: 90,
      type: "linear",
      stops: [
        { offset: 0, color: "#ffff00" },
        { offset: 1, color: "#884422" },
      ],
    });
    expect(engine.block.getTextRuns(text)).toMatchObject([
      { text: "Hello ", style: { fill: "#113355" } },
      { text: "SVG", style: { fontWeight: "bold", fill: "#884422" } },
      { text: "!", style: { fill: "#113355" } },
    ]);
    const exported = collectDesign(engine, true);
    const reopened = readSvg(await writeSvg(exported.pages[0], exported.warnings));
    expect(
      reopened.pages[0].layers.find((layer) => layer.kind === "rect" && layer.gradient),
    ).toMatchObject({ gradient: engine.block.getFillGradient(shape) });
    expect(reopened.pages[0].layers.find((layer) => layer.kind === "text")).toMatchObject({
      runs: [{ text: "Hello " }, { text: "SVG", style: { fontWeight: "bold" } }, { text: "!" }],
    });
  } finally {
    engine.dispose();
  }
});

it.each([
  "<script/>",
  "<foreignObject/>",
  '<rect onclick="f()"/>',
])("rejects unsupported active SVG content even inside definitions: %s", (content) =>
  expect(() => readSvg(svg(`<defs>${content}</defs>`))).toThrow("not supported"));

it("bounds the full SVG tree instead of only counting its direct children", () => {
  expect(() => readSvg(svg(`<defs>${"<g>".repeat(32)}${"</g>".repeat(32)}</defs>`))).toThrow(
    "nested too deeply",
  );
  expect(() => readSvg(svg(`<defs>${"<rect/>".repeat(5_000)}</defs>`))).toThrow("too many nodes");
});

it("allows local raster effects but refuses linked images and inline CSS", () => {
  const validate = (body: string) => validateSvgRasterTree(readSvgDocument(svg(body)).root);
  expect(() =>
    validate(
      '<defs><filter id="f"><feGaussianBlur stdDeviation="2"/></filter></defs><rect filter="url(#f)"/>',
    ),
  ).not.toThrow();
  expect(() => validate('<image href="https://example.com/test.png"/>')).toThrow(
    "linked resources",
  );
  expect(() => validate('<rect style="fill: red"/>')).toThrow("unsupported styling");
});
