// @vitest-environment happy-dom

import { colorToHex, EditxEngine, FILL_SOLID_COLOR } from "@editx/engine";
import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { collectDesign, createDesignJson } from "./engine-format";
import type { FormatDesign } from "./format-model";
import { writePptx } from "./pptx-export";
import { readPptxLineHeight } from "./pptx-text-layout";
import { readSvg, writeSvg } from "./svg-format";

it("keeps supported SVG elements editable and reports unsupported layers", async () => {
  const imported = readSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 300 200">
    <rect x="30" y="40" width="50" height="60" fill="#fa0"/>
    <ellipse cx="120" cy="60" rx="10" ry="15" fill="#315984"/>
    <text x="42" y="150" fill="#231111" font-family="Arial">Coffee &amp; quiet</text>
    <path id="unsupported" d="M0 0 L20 20"/>
  </svg>`);
  expect(imported.warnings).toEqual([expect.stringContaining("unsupported:")]);
  const engine = new EditxEngine();
  try {
    await engine.document.loadFromString(await createDesignJson(imported, "Morning"));
    expect(engine.template.listImagePlaceholders()).toEqual([]);
    const page = engine.scene.getPages()[0];
    const blocks = engine.block.getChildren(page);
    expect(blocks.map((id) => engine.block.getType(id))).toEqual(["graphic", "graphic", "text"]);
    for (const [index, expected] of ["#ffaa00", "#315984"].entries()) {
      const fill = engine.block.getFill(blocks[index]);
      if (fill === null) throw new Error("Expected an editable solid fill.");
      expect(colorToHex(engine.block.getColor(fill, FILL_SOLID_COLOR))).toBe(expected);
    }
    expect(engine.block.getTextRuns(blocks[2])[0].text).toBe("Coffee & quiet");
    const snapshot = collectDesign(engine, true);
    const output = readSvg(await writeSvg(snapshot.pages[0], snapshot.warnings));
    expect(output.pages[0].layers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "rect", x: 20, y: 20, fill: "#ffaa00" }),
        expect.objectContaining({ kind: "ellipse", fill: "#315984" }),
        expect.objectContaining({
          kind: "text",
          runs: [expect.objectContaining({ text: "Coffee & quiet" })],
        }),
      ]),
    );
  } finally {
    engine.dispose();
  }
});

it("writes native text and shapes to separate PPTX slides in order", async () => {
  const design: FormatDesign = {
    pages: [
      {
        width: 480,
        height: 640,
        layers: [
          {
            name: "Headline",
            kind: "text",
            x: 24,
            y: 48,
            width: 200,
            height: 60,
            runs: [
              {
                text: "Daily & quiet",
                style: { fontSize: 24, fill: "#112233", fontWeight: "bold" },
              },
            ],
          },
        ],
      },
      {
        width: 480,
        height: 640,
        layers: [
          {
            name: "Badge",
            kind: "ellipse",
            x: 20,
            y: 30,
            width: 50,
            height: 60,
            fill: "#ddeeff",
          },
        ],
      },
    ],
    warnings: [],
  };
  const file = await writePptx(design, "Morning");
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const presentation = strFromU8(archive["ppt/presentation.xml"]);
  const textSlide = strFromU8(archive["ppt/slides/slide1.xml"]);
  const shapeSlide = strFromU8(archive["ppt/slides/slide2.xml"]);
  expect(presentation).toContain('<p:sldSz cx="4572000" cy="6096000"');
  expect(textSlide).toContain('<a:off x="228600" y="457200"/>');
  expect(textSlide).toContain("<a:t>Daily &amp; quiet</a:t>");
  expect(textSlide).toMatch(/<a:rPr[^>]+sz="1800"[^>]+b="1"/);
  expect(shapeSlide).toContain('<a:prstGeom prst="ellipse">');
  expect(shapeSlide).toContain('<a:srgbClr val="DDEEFF"');
});

it("does not create an empty native document from an SVG without supported layers", async () => {
  const imported = readSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
    <image width="100" height="100" href="https://example.com/image.png"/>
  </svg>`);
  await expect(createDesignJson(imported, "External image")).rejects.toThrow("no supported layers");
});

it("preserves representable PowerPoint line spacing and warns about mixed paragraph spacing", async () => {
  const body = (second: number) =>
    new DOMParser().parseFromString(
      `<txBody><p><pPr><lnSpc><spcPts val="1680"/></lnSpc></pPr></p>
       <p><pPr><lnSpc><spcPts val="${second}"/></lnSpc></pPr></p></txBody>`,
      "application/xml",
    ).documentElement;
  const runs = [{ text: "First\nSecond", style: { fontSize: 16 } }];
  const warnings: string[] = [];
  const warn = () => warnings.push("Unsupported spacing");
  const lineHeight = readPptxLineHeight(body(1680), runs, warn);
  expect(warnings).toEqual([]);
  expect(readPptxLineHeight(body(1800), runs, warn)).toBeUndefined();
  expect(warnings).toEqual(["Unsupported spacing"]);
  const engine = new EditxEngine();
  try {
    const design: FormatDesign = {
      warnings: [],
      pages: [
        {
          width: 100,
          height: 100,
          layers: [
            { kind: "text", name: "Text", x: 0, y: 0, width: 100, height: 80, runs, lineHeight },
          ],
        },
      ],
    };
    await engine.document.loadFromString(await createDesignJson(design, "Line spacing"));
    const exported = collectDesign(engine, true);
    expect(exported.pages[0].layers[0]).toMatchObject({ lineHeight: expect.closeTo(1.4) });
    const file = await writePptx(exported, "Line spacing");
    const archive = unzipSync(new Uint8Array(await file.arrayBuffer()));
    expect(strFromU8(archive["ppt/slides/slide1.xml"])).toContain('<a:spcPts val="1680"/>');
  } finally {
    engine.dispose();
  }
});
