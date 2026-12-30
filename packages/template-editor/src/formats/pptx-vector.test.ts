// @vitest-environment happy-dom

import {
  colorToHex,
  EditxEngine,
  FILL_SOLID_COLOR,
  hexToColor,
  SHAPE_PATH_DATA,
} from "@editx/engine";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { expect, it, vi } from "vitest";
import { collectDesign, createDesignJson } from "./engine-format";
import { writePptx } from "./pptx-export";
import { readPptx } from "./pptx-import";
import { DRAWING, PPT, REL } from "./pptx-package";
import { readSvg, writeSvg } from "./svg-format";

const ns = `xmlns:p="${PPT}" xmlns:a="${DRAWING}" xmlns:r="${REL}"`;
const rels = (kind: string, target: string) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="${REL}/${kind}" Target="${target}"/>
  </Relationships>`;

function fixture(svg: string) {
  const parts = {
    "ppt/presentation.xml": `<p:presentation ${ns}><p:sldIdLst><p:sldId r:id="rId1"/></p:sldIdLst>
      <p:sldSz cx="952500" cy="952500"/></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": rels("slide", "slides/slide1.xml"),
    "ppt/slides/_rels/slide1.xml.rels": rels("image", "../media/image.svg"),
    "ppt/slides/slide1.xml": `<p:sld ${ns}><p:cSld><p:spTree><p:sp>
      <p:nvSpPr><p:cNvPr name="Illustration"/></p:nvSpPr><p:spPr>
      <a:xfrm><a:off x="0" y="0"/><a:ext cx="762000" cy="381000"/></a:xfrm>
      <a:custGeom><a:pathLst><a:path w="80" h="40">
        <a:moveTo><a:pt x="0" y="0"/></a:moveTo>
        <a:lnTo><a:pt x="80" y="0"/></a:lnTo><a:lnTo><a:pt x="80" y="40"/></a:lnTo>
        <a:lnTo><a:pt x="0" y="40"/></a:lnTo><a:close/>
      </a:path></a:pathLst></a:custGeom>
      <a:blipFill><a:blip><a:extLst><a:ext>
        <svgBlip xmlns="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="rId1"/>
      </a:ext></a:extLst></a:blip><a:stretch><a:fillRect/></a:stretch></a:blipFill>
      </p:spPr></p:sp></p:spTree></p:cSld></p:sld>`,
    "ppt/media/image.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 40 30">${svg}</svg>`,
  };
  return readPackage(
    zipSync(Object.fromEntries(Object.entries(parts).map(([p, s]) => [p, strToU8(s)]))),
  );
}

function readPackage(bytes: Uint8Array) {
  const getAttributeNS = Element.prototype.getAttributeNS;
  // Happy DOM does not assign namespaces to prefixed XML attributes.
  const attributes = vi.spyOn(Element.prototype, "getAttributeNS").mockImplementation(function (
    this: Element,
    namespace,
    name,
  ) {
    return (
      getAttributeNS.call(this, namespace, name) ??
      (namespace === REL ? this.getAttribute(`r:${name}`) : null)
    );
  });
  try {
    return readPptx(bytes);
  } finally {
    attributes.mockRestore();
  }
}

it("imports an SVG-only PPTX illustration as a recolorable cubic path with a local origin", async () => {
  const design = fixture(
    '<g><path fill="#246" fill-rule="evenodd" d="M10 20C20 20 30 35 40 45L10 45Z"/></g>',
  );
  expect(design.warnings).toEqual([expect.stringContaining("even-odd")]);
  const engine = new EditxEngine();
  try {
    await engine.document.loadFromString(await createDesignJson(design, "Illustration"));
    const { block } = engine;
    const [id] = block.getChildren(engine.scene.getPages()[0]);
    expect(block.getType(id)).toBe("graphic");
    expect(block.getKind(id)).toBe("path");
    expect(block.getSize(id)).toEqual({ width: 80, height: 40 });
    const shape = block.getShape(id);
    const fill = block.getFill(id);
    if (shape === null || fill === null) throw new Error("Expected an editable path and fill.");
    expect(block.getString(shape, SHAPE_PATH_DATA)).toBe("M0 0 C10 0 20 15 30 25 L0 25 Z");
    expect(colorToHex(block.getColor(fill, FILL_SOLID_COLOR))).toBe("#224466");
    block.setColor(fill, FILL_SOLID_COLOR, hexToColor("#abcdef"));
    expect(colorToHex(block.getColor(fill, FILL_SOLID_COLOR))).toBe("#abcdef");
    engine.undo();
    expect(colorToHex(block.getColor(fill, FILL_SOLID_COLOR))).toBe("#224466");
  } finally {
    engine.dispose();
  }
});

it("exports edited paths as SVG and native PPTX freeform geometry and reimports the frame", async () => {
  const design = fixture(
    '<path fill="#246" d="M10 20C20 20 30 35 40 45L10 45Z M20 25L22 27L20 29Z"/>',
  );
  const engine = new EditxEngine();
  try {
    await engine.document.loadFromString(await createDesignJson(design, "Illustration"));
    const { block } = engine;
    const [id] = block.getChildren(engine.scene.getPages()[0]);
    block.setRotation(id, 20);
    const fill = block.getFill(id);
    if (fill === null) throw new Error("Expected an editable fill.");
    block.setColor(fill, FILL_SOLID_COLOR, hexToColor("#abcdef"));
    const exported = collectDesign(engine, true);
    const [layer] = exported.pages[0].layers;
    expect(layer).toMatchObject({ kind: "path", fill: "#abcdef" });
    const svg = await writeSvg(exported.pages[0], exported.warnings);
    expect(svg).toContain("<path ");
    expect(readSvg(svg).pages[0].layers.find((item) => item.kind === "path")).toEqual(layer);

    const file = await writePptx(exported, "Illustration");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const zip = unzipSync(bytes);
    const slide = strFromU8(zip["ppt/slides/slide1.xml"]);
    expect(slide).toContain("<a:custGeom>");
    expect(slide).toContain("<a:cubicBezTo>");
    expect(slide.match(/<a:moveTo>/g)).toHaveLength(2);
    expect(slide).not.toContain("<p:pic>");
    // Happy DOM also drops r:id when the unqualified id is declared first.
    zip["ppt/presentation.xml"] = strToU8(
      strFromU8(zip["ppt/presentation.xml"]).replace(/(<p:sldId) id="\d+"( r:id=)/g, "$1$2"),
    );
    const reimported = readPackage(zipSync(zip));
    expect(reimported.warnings).toEqual([]);
    expect(reimported.pages[0].layers[0]).toMatchObject({
      kind: "path",
      rotation: 20,
      width: 80,
      height: 40,
      fill: "#ABCDEF",
      pathData: "M0 0 C20 0 40 20 60 33.333333 L0 33.333333 Z M20 6.666667 L24 9.333333 L20 12 Z",
    });
    expect(exported.warnings).toEqual([]);
  } finally {
    engine.dispose();
  }
});

it("does not import embedded SVG markup with external references or unsupported styling", () => {
  const design = fixture(
    '<path fill="#246" d="M10 20L30 30L10 40Z" filter="url(https://example.com/f.svg#f)"/>',
  );
  expect(design.pages[0].layers).toEqual([]);
  expect(design.warnings).toEqual([expect.stringContaining("Illustration: unsupported")]);
});
