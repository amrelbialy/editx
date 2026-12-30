import type { TextRun } from "@editx/engine";
import { unzipSync } from "fflate";
import {
  child,
  type FormatDesign,
  type FormatPage,
  type Layer,
  MAX_FILE_BYTES,
  MAX_LAYERS,
  num,
  validFrame,
} from "./format-model";
import { createPptxColorReader } from "./pptx-colors";
import { readFreeform } from "./pptx-freeform";
import { readPictureMask, readSourceCrop } from "./pptx-image-mask";
import { PPT, REL, readPart, relationships } from "./pptx-package";
import { hasShapeStroke, readShapeStroke } from "./pptx-stroke";
import { readPptxLineHeight } from "./pptx-text-layout";
import { EMU_PER_PIXEL, groupMapping, hasFlip, readFrame, slideMapping } from "./pptx-transform";
import { isSvgVectorPart, readSvgVector, svgBlipPath } from "./pptx-vector";

const MAX_SLIDES = 30;

function textRuns(
  body: Element,
  solid: (node: Element | undefined) => string | undefined,
): TextRun[] {
  const runs: TextRun[] = [];
  for (const paragraph of Array.from(body.children).filter((node) => node.localName === "p")) {
    if (runs.length) runs.push({ text: "\n", style: {} });
    for (const node of paragraph.children) {
      if (node.localName === "br") {
        runs.push({ text: "\n", style: {} });
        continue;
      }
      if (!["r", "fld"].includes(node.localName)) continue;
      const text = child(node, "t")?.textContent;
      if (!text) continue;
      const props = child(node, "rPr") ?? child(child(paragraph, "pPr"), "defRPr");
      runs.push({
        text,
        style: {
          fontSize: num(props, "sz", 1200) / 75,
          fontFamily: child(props, "latin")?.getAttribute("typeface") ?? undefined,
          fill: solid(props),
          fontWeight: props?.getAttribute("b") === "1" ? "bold" : undefined,
          fontStyle: props?.getAttribute("i") === "1" ? "italic" : undefined,
        },
      });
    }
  }
  return runs;
}

function embeddedRaster(
  zip: Record<string, Uint8Array>,
  path: string | undefined,
  cache: Map<string, string>,
): string | undefined {
  if (!path || !/^ppt\/media\/[\w.-]+\.(png|jpe?g)$/i.test(path) || !zip[path]) return;
  const existing = cache.get(path);
  if (existing) return existing;
  const bytes = zip[path];
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const src = `data:image/${/\.png$/i.test(path) ? "png" : "jpeg"};base64,${btoa(binary)}`;
  cache.set(path, src);
  return src;
}

export function readPptx(bytes: Uint8Array): FormatDesign {
  let expanded = 0;
  const zip = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      if (
        !isSvgVectorPart(name, originalSize) &&
        !/^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|(?:slides|slideLayouts|slideMasters)\/(?:_rels\/)?[\w.-]+\.xml(?:\.rels)?|theme\/[\w.-]+\.xml|media\/[\w.-]+\.(?:png|jpe?g))$/i.test(
          name,
        )
      )
        return false;
      expanded += originalSize;
      if (expanded > MAX_FILE_BYTES * 2) throw new Error("This PPTX is too large when unpacked.");
      return true;
    },
  });
  const source = "ppt/presentation.xml";
  const presentation = readPart(zip, source, "presentation", PPT);
  if (!presentation) throw new Error("PPTX presentation XML is missing.");
  const slideSize = child(presentation, "sldSz");
  const width = num(slideSize, "cx") / EMU_PER_PIXEL;
  const height = num(slideSize, "cy") / EMU_PER_PIXEL;
  if (!validFrame({ x: 0, y: 0, width, height })) throw new Error("Invalid PPTX slide size.");
  const slides = Array.from(child(presentation, "sldIdLst")?.children ?? []);
  if (slides.length < 1 || slides.length > MAX_SLIDES)
    throw new Error("Expected 1–30 PPTX slides.");
  const slideTargets = relationships(zip, source, "slide");
  const readColors = createPptxColorReader(zip);
  const cache = new Map<string, string>();
  const warnings: string[] = [];
  const embeddedFonts = child(presentation, "embeddedFontLst");
  if (embeddedFonts?.childElementCount) {
    const names = new Set(
      Array.from(embeddedFonts.children)
        .map((entry) => child(entry, "font")?.getAttribute("typeface")?.trim())
        .filter(Boolean),
    );
    const detail = names.size ? ` (${[...names].join(", ")})` : "";
    warnings.push(
      `Embedded fonts${detail} were not loaded. Install or supply them to avoid text fallback.`,
    );
  }
  let count = 0;
  const pages = slides.map((slide, index): FormatPage => {
    const path = slideTargets.get(slide.getAttributeNS(REL, "id") ?? "");
    const root = readPart(zip, path, "sld", PPT);
    if (!path || !root) throw new Error(`PPTX slide ${index + 1} XML is missing.`);
    const data = child(root, "cSld");
    const readSolid = readColors(path, root);
    const media = relationships(zip, path, "image");
    const layers: Layer[] = [];
    const warn = (message: string) => warnings.push(`Slide ${index + 1}: ${message}`);
    const walk = (parent: Element | undefined, map: typeof slideMapping, depth: number) => {
      if (depth > 16) throw new Error("PPTX groups are nested too deeply.");
      for (const node of parent?.children ?? []) {
        const tag = node.localName;
        if (["nvGrpSpPr", "grpSpPr", "extLst"].includes(tag)) continue;
        if (++count > MAX_LAYERS) throw new Error("This PPTX has too many layers.");
        if (tag === "grpSp") {
          const name = child(child(node, "nvGrpSpPr"), "cNvPr")?.getAttribute("name") ?? "Group";
          const transform = child(child(node, "grpSpPr"), "xfrm");
          const group = groupMapping(transform, map);
          if (group) {
            warn(`${name}: group hierarchy was flattened; layers remain editable.`);
            if (hasFlip(transform)) warn(`${name}: group flip was not retained.`);
            walk(node, group, depth + 1);
          } else {
            warn(`${name}: unsupported group geometry; group skipped.`);
          }
          continue;
        }
        const properties = child(node, "spPr");
        const transform = child(properties, "xfrm");
        const { frame, skewed } = readFrame(transform, map);
        const name =
          child(node.firstElementChild ?? undefined, "cNvPr")?.getAttribute("name") ?? tag;
        if (!validFrame(frame)) {
          warn(`${name}: unsupported layer geometry; skipped.`);
          continue;
        }
        if (hasFlip(transform)) warn(`${name}: flip was not retained.`);
        if (skewed) warn(`${name}: skew from the group transform was approximated.`);
        let warnedColor = false;
        const solid = (node: Element | undefined) =>
          readSolid(node, () => {
            if (!warnedColor) warn(`${name}: some theme color styling was not retained.`);
            warnedColor = true;
          });
        const body = child(node, "txBody");
        const runs = body ? textRuns(body, solid) : [];
        const fills = child(node, "blipFill") ?? child(properties, "blipFill");
        const embed = child(fills, "blip")?.getAttributeNS(REL, "embed");
        const preset = child(properties, "prstGeom")?.getAttribute("prst");
        const fill = solid(properties);
        const line = child(properties, "ln");
        const hasOutline = hasShapeStroke(line);
        const src = embed ? embeddedRaster(zip, media.get(embed), cache) : undefined;
        const vectorPath = svgBlipPath(fills, media);
        const vector =
          fills && vectorPath && !runs.length
            ? readSvgVector(zip[vectorPath], properties, fills)
            : undefined;
        const freeform =
          !fills && !runs.length && fill
            ? readFreeform(child(properties, "custGeom"), frame)
            : undefined;
        if (vector) {
          const { evenOdd, ...shape } = vector;
          if (evenOdd) warn(`${name}: SVG even-odd fill was imported using nonzero winding.`);
          layers.push({ ...frame, name, kind: "path", ...shape });
        } else if (freeform && fill) {
          const { width, height } = frame;
          layers.push({
            ...frame,
            name,
            kind: "path",
            pathData: freeform,
            fill,
            viewBox: { width, height },
          });
        } else if (fills && src) {
          if (vectorPath) warn(`${name}: unsupported SVG artwork; the raster fallback was used.`);
          const mask = readPictureMask(child(properties, "custGeom"), fills, frame);
          const rectangular = tag === "pic" && preset === "rect";
          const sourceCrop = rectangular ? readSourceCrop(fills) : undefined;
          if (!mask && !sourceCrop && (!rectangular || child(fills, "srcRect"))) {
            warn(`${name}: image mask or crop was not retained.`);
          }
          layers.push({ ...frame, name, kind: "image", src, mask, sourceCrop });
        } else if (runs.length) {
          const alignment = child(child(body, "p"), "pPr");
          const align = alignment?.getAttribute("algn");
          const anchor = child(body, "bodyPr")?.getAttribute("anchor");
          if (anchor && anchor !== "t") warn(`${name}: vertical text alignment was not retained.`);
          if (fill) warn(`${name}: text box background was not retained.`);
          layers.push({
            ...frame,
            name,
            kind: "text",
            runs,
            align: align === "ctr" ? "center" : align === "r" ? "right" : "left",
            baseline: !anchor || anchor === "t" ? "font" : undefined,
            lineHeight: readPptxLineHeight(body, runs, () =>
              warn(`${name}: paragraph line spacing was not retained.`),
            ),
          });
        } else if (
          (preset === "rect" || preset === "ellipse") &&
          (fill || (hasOutline && child(properties, "noFill")))
        ) {
          const stroke = hasOutline
            ? readShapeStroke(line, solid, () =>
                warn(`${name}: unsupported outline was not retained.`),
              )
            : undefined;
          if (!fill && !stroke) continue;
          layers.push({ ...frame, name, kind: preset, fill, stroke });
        } else {
          warn(`${name}: unsupported layer, image format, or fill; skipped.`);
          continue;
        }
        if (hasOutline && (runs.length || vector || freeform || (fills && src)))
          warn(`${name}: outline was not retained.`);
        if (child(properties, "effectLst")?.childElementCount || child(properties, "effectDag"))
          warn(`${name}: effects were not retained.`);
      }
    };
    walk(child(data, "spTree"), slideMapping, 0);
    const background = readSolid(child(child(data, "bg"), "bgPr"), () =>
      warn("Background theme color styling was not retained."),
    );
    return { width, height, layers, background };
  });
  return { pages, warnings };
}
