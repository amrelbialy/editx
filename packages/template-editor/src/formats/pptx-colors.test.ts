// @vitest-environment happy-dom

import { strToU8 } from "fflate";
import { expect, it } from "vitest";
import { child, parseXml } from "./format-model";
import { createPptxColorReader } from "./pptx-colors";
import { DRAWING, PPT, REL } from "./pptx-package";

const ns = `xmlns:p="${PPT}" xmlns:a="${DRAWING}" xmlns:r="${REL}"`;
const rels = (kind: string, target: string) =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="${REL}/${kind}" Target="${target}"/>
  </Relationships>`;

function fixture(override: string, modifier = "") {
  const parts = {
    "ppt/slides/_rels/slide1.xml.rels": rels("slideLayout", "../slideLayouts/slideLayout1.xml"),
    "ppt/slideLayouts/slideLayout1.xml": `<p:sldLayout ${ns}>
      <p:clrMapOvr><a:overrideClrMapping accent1="accent2"/></p:clrMapOvr>
    </p:sldLayout>`,
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": rels(
      "slideMaster",
      "../slideMasters/slideMaster1.xml",
    ),
    "ppt/slideMasters/slideMaster1.xml": `<p:sldMaster ${ns}>
      <p:clrMap bg1="lt1" tx1="dk2"/>
    </p:sldMaster>`,
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": rels("theme", "../theme/theme2.xml"),
    "ppt/theme/theme2.xml": `<a:theme ${ns}><a:themeElements><a:clrScheme>
      <a:lt1><a:sysClr val="window" lastClr="FAFAFA"/></a:lt1>
      <a:dk2><a:srgbClr val="222222"/></a:dk2>
      <a:accent1><a:srgbClr val="123456"/></a:accent1>
      <a:accent2><a:srgbClr val="654321"/></a:accent2>
    </a:clrScheme></a:themeElements></a:theme>`,
  };
  const slide = parseXml(
    `<p:sld ${ns}><p:cSld>
      <p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill></p:bgPr>
      <p:spPr><a:solidFill><a:schemeClr val="accent1">${modifier}</a:schemeClr></a:solidFill></p:spPr>
      <a:rPr><a:solidFill><a:schemeClr val="tx1"/></a:solidFill></a:rPr>
    </p:cSld>${override}</p:sld>`,
    "sld",
    PPT,
  );
  const zip = Object.fromEntries(Object.entries(parts).map(([path, xml]) => [path, strToU8(xml)]));
  const solid = createPptxColorReader(zip)("ppt/slides/slide1.xml", slide);
  const warnings: string[] = [];
  const read = (name: string) =>
    solid(child(child(slide, "cSld"), name), () => warnings.push(name));
  return { read, warnings };
}

it("resolves the referenced master theme and layout color mapping for editable slide content", () => {
  const { read, warnings } = fixture("");
  expect([read("bgPr"), read("spPr"), read("rPr")]).toEqual(["#FAFAFA", "#654321", "#222222"]);
  expect(warnings).toEqual([]);
});

it("honors a slide override and reports unsupported color adjustments", () => {
  const { read, warnings } = fixture(
    '<p:clrMapOvr><a:overrideClrMapping accent1="accent1"/></p:clrMapOvr>',
    '<a:tint val="25000"/>',
  );
  expect(read("spPr")).toBe("#123456");
  expect(warnings).toEqual(["spPr"]);
});
