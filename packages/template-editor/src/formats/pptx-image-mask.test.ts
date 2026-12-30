// @vitest-environment happy-dom

import * as editx from "@editx/engine";
import { strFromU8, unzipSync } from "fflate";
import { expect, it, vi } from "vitest";
import { collectDesign, createDesignJson } from "./engine-format";
import { child } from "./format-model";
import { writePptx } from "./pptx-export";
import { pictureCrop, readPictureMask, readSourceCrop } from "./pptx-image-mask";
import { readSvg, writeSvg } from "./svg-format";

const frame = { x: 0, y: 0, width: 80, height: 100 };

function maskFromXml(right = "-25000") {
  const root = new DOMParser().parseFromString(
    `<root><custGeom><pathLst><path w="800" h="1000">
      <moveTo><pt x="0" y="0"/></moveTo><lnTo><pt x="800" y="0"/></lnTo>
      <lnTo><pt x="0" y="1000"/></lnTo><close/>
    </path></pathLst></custGeom><blipFill><blip/><stretch><fillRect r="${right}"/></stretch></blipFill></root>`,
    "application/xml",
  ).documentElement;
  const fill = child(root, "blipFill");
  if (!fill) throw new Error("Missing test image fill.");
  return readPictureMask(child(root, "custGeom"), fill, frame);
}

it("keeps the imported mask editable when replacing the picture, including undo", async () => {
  const mask = maskFromXml();
  if (!mask) throw new Error("Expected an editable mask.");
  const image = new Image();
  Object.defineProperties(image, { naturalWidth: { value: 200 }, naturalHeight: { value: 200 } });
  const load = vi.spyOn(editx, "loadImage").mockResolvedValue(image);
  const src = "data:image/png;base64,AAAA";
  const engine = new editx.EditxEngine();
  try {
    const design = {
      pages: [
        {
          width: 100,
          height: 100,
          layers: [{ ...frame, kind: "image" as const, src, mask, name: "Photo", rotation: 90 }],
        },
      ],
      warnings: [],
    };
    await engine.document.loadFromString(await createDesignJson(design, "Masked photo"));
    const id = engine.block.getChildren(engine.scene.getPages()[0])[0];
    expect(engine.block.getPosition(id)).toEqual({ x: 90, y: expect.closeTo(10, 8) });
    expect(engine.block.getRotation(id)).toBe(90);
    expect(collectDesign(engine, true).pages[0].layers[0]).toMatchObject({
      x: 0,
      y: 0,
      rotation: 90,
    });
    const shape = engine.block.getShape(id);
    if (shape === null) throw new Error("Expected a shape block.");
    const path = () => engine.block.getString(shape, editx.SHAPE_PATH_DATA);
    expect(path()).toBe("M0.0000 0.0000 L80.0000 0.0000 L0.0000 100.0000 Z");
    expect(engine.block.getFillImage(id)).toMatchObject({
      src,
      scale: 1,
      offsetX: -20,
      offsetY: 0,
    });
    expect(design.warnings).toEqual([]);

    const exported = collectDesign(engine, true);
    exported.pages[0].layers.unshift({ ...frame, kind: "image", src, name: "Unmasked photo" });
    const file = await writePptx(exported, "Masked photo");
    const zip = unzipSync(new Uint8Array(await file.arrayBuffer()));
    const slide = strFromU8(zip["ppt/slides/slide1.xml"]);
    expect(slide.match(/<p:pic>/g)).toHaveLength(1);
    expect(slide).toContain('<a:fillRect l="0" t="0" r="-25000" b="0"/>');
    const props = new DOMParser()
      .parseFromString(slide, "application/xml")
      .getElementsByTagName("p:sp")[0]
      ?.getElementsByTagName("p:spPr")[0];
    const fill = child(props, "blipFill");
    if (!fill) throw new Error("Expected a native picture fill.");
    expect(readPictureMask(child(props, "custGeom"), fill, frame)).toEqual(mask);
    expect(
      Object.entries(zip)
        .filter(([key]) => key.startsWith("ppt/media/") && key.endsWith(".png"))
        .map(([, data]) => data),
    ).toContainEqual(Uint8Array.of(0, 0, 0));
    expect(exported.warnings).toEqual([]);
    const svg = readSvg(await writeSvg(exported.pages[0], exported.warnings));
    expect(exported.warnings).toEqual([]);
    expect(svg.warnings).toEqual([]);
    expect(svg.pages[0].layers.at(-1)).toMatchObject({
      ...frame,
      name: "Photo",
      rotation: 90,
      src,
      mask,
    });
    const roundTrip = new editx.EditxEngine();
    try {
      await roundTrip.document.loadFromString(await createDesignJson(svg, "SVG masked photo"));
      const svgId = roundTrip.block.getChildren(roundTrip.scene.getPages()[0]).at(-1);
      if (svgId === undefined) throw new Error("Expected an SVG photo mask.");
      expect(roundTrip.block.getKind(svgId)).toBe("path");
      expect(roundTrip.block.getFillImage(svgId)).toMatchObject({ src, scale: 1, offsetX: -20 });
    } finally {
      roundTrip.dispose();
    }
    expect(svg.warnings).toEqual([]);

    const replacement = { type: "url", url: "data:image/png;base64,BBBB" } as const;
    engine.block.setFillImageSource(id, replacement);
    expect(engine.block.getFillImageSource(id)).toEqual(replacement);
    expect(path()).toContain("L80.0000 0.0000");
    engine.undo();
    expect(engine.block.getFillImage(id)?.src).toBe(src);
    engine.block.updateFillImage(id, { rotation: 30 });
    expect(collectDesign(engine, true).warnings).toEqual([
      expect.stringContaining("image mask and crop were not retained"),
    ]);
  } finally {
    load.mockRestore();
    engine.dispose();
  }
});

it("keeps the crop offset when a stretched fill needs uniform scaling", () => {
  const mask = maskFromXml("-50000");
  if (!mask) throw new Error("Expected an editable mask.");
  expect(pictureCrop(frame, mask, 200, 200)).toEqual({
    scale: 1.2,
    offsetX: expect.closeTo(-100 / 3),
    offsetY: 0,
    approximate: true,
  });
});

const sourceFill = (left: number, top: number, right: number) =>
  new DOMParser().parseFromString(
    `<blipFill><srcRect l="${left}" t="${top}" r="${right}"/><stretch><fillRect/></stretch></blipFill>`,
    "application/xml",
  ).documentElement;

it("rejects cropped picture frames with no visible source pixels", () => {
  expect(readSourceCrop(sourceFill(95000, 0, 12500))).toBeUndefined();
  expect(readSourceCrop(sourceFill(100000, 0, -25000))).toBeUndefined();
});

it.each([
  { left: 25000, top: 12500, right: 12500, x: 80, y: 30, w: 200, h: 210 },
  { left: 17164, top: -13302, right: 0, x: 54.9248, y: -31.9248, w: 265.0752, h: 271.9248 },
  { left: 0, top: -12500, right: 0, x: 0, y: -30, w: 320, h: 270 },
])("round-trips an editable native crop with left=$left, top=$top", async (fixture) => {
  const { left, top, right, x, y, w, h } = fixture;
  const sourceCrop = readSourceCrop(sourceFill(left, top, right));
  expect(sourceCrop).toEqual({
    left: left / 100000,
    top: top / 100000,
    right: right / 100000,
    bottom: 0,
  });
  const image = new Image();
  Object.defineProperties(image, { naturalWidth: { value: 320 }, naturalHeight: { value: 240 } });
  const load = vi.spyOn(editx, "loadImage").mockResolvedValue(image);
  const engine = new editx.EditxEngine();
  try {
    const src = "data:image/png;base64,AAAA";
    await engine.document.loadFromString(
      await createDesignJson(
        {
          pages: [
            {
              width: 100,
              height: 100,
              layers: [{ ...frame, kind: "image", name: "Photo", src, sourceCrop }],
            },
          ],
          warnings: [],
        },
        "Cropped photo",
      ),
    );
    const { block } = engine;
    const id = block.getChildren(engine.scene.getPages()[0])[0];
    expect(block.getType(id)).toBe("image");
    expect(block.getSize(id)).toEqual({ width: 80, height: 100 });
    expect(block.hasCrop(id)).toBe(true);
    expect(block.getCropTranslationX(id)).toBeCloseTo(x);
    expect(block.getCropTranslationY(id)).toBeCloseTo(y);
    expect(block.getFloat(id, editx.CROP_WIDTH)).toBeCloseTo(w);
    expect(block.getFloat(id, editx.CROP_HEIGHT)).toBeCloseTo(h);
    const design = collectDesign(engine, true);
    expect(design.warnings).toEqual([]);
    const exported = await writePptx(design, "Cropped photo");
    const zip = unzipSync(new Uint8Array(await exported.arrayBuffer()));
    const slide = strFromU8(zip["ppt/slides/slide1.xml"]);
    expect(slide).toContain(`<a:srcRect l="${left}" r="${right}" t="${top}" b="0"/>`);
    expect(slide).toContain('<a:ext cx="762000" cy="952500"/>');
    const media = Object.keys(zip).find((path) => /^ppt\/media\/.+\.png$/.test(path));
    if (!media) throw new Error("Expected the original picture in the PPTX package.");
    expect(zip[media]).toEqual(Uint8Array.of(0, 0, 0));
    const svg = readSvg(await writeSvg(design.pages[0], design.warnings));
    expect(svg.warnings).toEqual([]);
    expect(design.warnings).toEqual([]);
    expect(svg.pages[0].layers.at(-1)).toMatchObject({
      src,
      sourceCrop: {
        left: expect.closeTo(left / 100000, 10),
        top: expect.closeTo(top / 100000, 10),
        right: expect.closeTo(right / 100000, 10),
        bottom: expect.closeTo(0, 10),
      },
    });
    const roundTrip = new editx.EditxEngine();
    try {
      await roundTrip.document.loadFromString(await createDesignJson(svg, "SVG cropped photo"));
      const svgId = roundTrip.block.getChildren(roundTrip.scene.getPages()[0]).at(-1);
      if (svgId === undefined) throw new Error("Expected an SVG cropped photo.");
      expect(roundTrip.block.hasCrop(svgId)).toBe(true);
      expect(roundTrip.block.getCropTranslationX(svgId)).toBeCloseTo(x);
      expect(roundTrip.block.getCropTranslationY(svgId)).toBeCloseTo(y);
      expect(roundTrip.block.getString(svgId, editx.IMAGE_SRC)).toBe(src);
    } finally {
      roundTrip.dispose();
    }
    block.resetCrop(id);
    expect(block.hasCrop(id)).toBe(false);
    engine.undo();
    expect(block.hasCrop(id)).toBe(true);
    expect(block.getCropTranslationY(id)).toBeCloseTo(y);
    expect(block.getString(id, editx.IMAGE_SRC)).toBe(src);
    block.setCropTranslationX(id, 320);
    expect(collectDesign(engine, true).warnings).toEqual([
      expect.stringContaining("unsupported image crop was not retained"),
    ]);
  } finally {
    load.mockRestore();
    engine.dispose();
  }
});
