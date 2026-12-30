import {
  color,
  escapeXml,
  type FormatDesign,
  type FormatPage,
  type Layer,
  MAX_LAYERS,
  num,
  parseXml,
  rasterDataUrl,
  validFrame,
} from "./format-model";
import { svgRotation } from "./svg-frame";
import { readSvgClip, svgBounds, writeSvgClip } from "./svg-image-clip";
import { readSvgPath } from "./svg-vector";

const SVG_NS = "http://www.w3.org/2000/svg";

function dimension(root: Element, key: string): number {
  return Number(root.getAttribute(key)?.trim().replace(/px$/, ""));
}

export function readSvg(xml: string): FormatDesign {
  const root = parseXml(xml, "svg", SVG_NS);
  const viewBox = root
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (viewBox && (viewBox.length !== 4 || !viewBox.every(Number.isFinite))) {
    throw new Error("Invalid SVG viewBox.");
  }
  const [left, top, width, height] = viewBox ?? [
    0,
    0,
    dimension(root, "width"),
    dimension(root, "height"),
  ];
  if (!validFrame({ x: left, y: top, width, height })) {
    throw new Error("SVG requires a valid viewBox or pixel dimensions.");
  }
  const layers: Layer[] = [];
  const warnings: string[] = [];
  const nodes = Array.from(root.children);
  if (nodes.length > MAX_LAYERS) throw new Error("This SVG has too many top-level elements.");
  if (root.attributes.length > 0) {
    const presentation = [
      "style",
      "class",
      "transform",
      "fill",
      "stroke",
      "font-family",
      "opacity",
    ];
    if (presentation.some((key) => root.hasAttribute(key))) {
      warnings.push("SVG root styles and transforms were not applied.");
    }
  }
  for (const node of nodes) {
    const tag = node.localName;
    if (node.namespaceURI !== SVG_NS || ["title", "desc", "metadata"].includes(tag)) continue;
    const name = node.getAttribute("id") ?? `<${tag}>`;
    if (tag === "svg" && node.firstElementChild?.localName === "defs") {
      const image = readSvgClip(node, left, top);
      if (image) layers.push(image);
      else warnings.push(`${name}: unsupported SVG image clip; skipped.`);
      continue;
    }
    if (tag === "path" || tag === "svg") {
      const path = readSvgPath(node, [left, top, width, height], (warning) =>
        warnings.push(warning),
      );
      if (path) layers.push(path);
      else warnings.push(`${name}: unsupported SVG vector path or styling; skipped.`);
      continue;
    }
    const unsupported = [
      "clip-path",
      "mask",
      "filter",
      "style",
      "class",
      "stroke",
      "opacity",
      "fill-opacity",
      "rx",
      "ry",
    ];
    const ellipseRadii = tag === "ellipse" || tag === "circle";
    if (
      unsupported.some(
        (key) => !(ellipseRadii && ["rx", "ry"].includes(key)) && node.hasAttribute(key),
      )
    ) {
      warnings.push(`${name}: SVG effects or styling were not retained.`);
    }
    if (node.getAttribute("display") === "none" || node.getAttribute("visibility") === "hidden") {
      continue;
    }
    if (node.hasAttribute("transform")) warnings.push(`${name}: SVG transform was not applied.`);
    const x = num(node, "x") - left;
    const y = num(node, "y") - top;
    const frame = { x, y, width: num(node, "width"), height: num(node, "height") };
    const fill =
      color(node.getAttribute("fill")) ?? (node.hasAttribute("fill") ? undefined : "#000000");
    const src =
      node.getAttribute("href") ?? node.getAttributeNS("http://www.w3.org/1999/xlink", "href");
    let layer: Layer | undefined;
    if (tag === "rect" && fill) {
      layer = { ...frame, name, kind: "rect", fill };
    } else if (ellipseRadii && fill) {
      const rx = num(node, tag === "circle" ? "r" : "rx");
      const ry = num(node, tag === "circle" ? "r" : "ry");
      layer = {
        name,
        kind: "ellipse",
        fill,
        width: rx * 2,
        height: ry * 2,
        x: num(node, "cx") - left - rx,
        y: num(node, "cy") - top - ry,
      };
    } else if (tag === "image" && rasterDataUrl(src)) {
      layer = { ...frame, name, kind: "image", src };
    } else if (tag === "text" && fill && node.children.length === 0 && node.textContent?.trim()) {
      const fontSize = num(node, "font-size", 16);
      const text = node.textContent;
      const fontFamily = node.getAttribute("font-family") ?? undefined;
      const anchor = node.getAttribute("text-anchor");
      const align = anchor === "middle" ? "center" : anchor === "end" ? "right" : "left";
      const textWidth = Math.max(width - x, text.length * fontSize);
      layer = {
        name,
        kind: "text",
        align,
        x: x - (align === "center" ? textWidth / 2 : align === "right" ? textWidth : 0),
        y: node.getAttribute("dominant-baseline") === "hanging" ? y : y - fontSize * 0.8,
        width: textWidth,
        height: fontSize * 1.5,
        runs: [
          {
            text,
            style: {
              fontSize,
              fontFamily,
              fill,
              fontWeight: node.getAttribute("font-weight") ?? undefined,
              fontStyle: node.getAttribute("font-style") ?? undefined,
            },
          },
        ],
      };
    }
    if (layer && validFrame(layer)) layers.push(layer);
    else warnings.push(`${name}: unsupported SVG element or geometry; skipped.`);
  }
  return { pages: [{ width, height, layers }], warnings };
}

async function writeLayer(layer: Layer, warnings: string[], index: number): Promise<string> {
  const { x, y, width, height, name } = layer;
  const bounds = svgBounds(layer);
  const transform = svgRotation(layer);
  if (layer.kind === "rect" || layer.kind === "ellipse") {
    const stroke = layer.stroke
      ? ` stroke="${layer.stroke.color}" stroke-width="${layer.stroke.width}"`
      : "";
    const paint = `fill="${layer.fill ?? "none"}"${stroke}`;
    return layer.kind === "rect"
      ? `<rect ${bounds}${transform} ${paint}/>`
      : `<ellipse cx="${x + width / 2}" cy="${y + height / 2}" rx="${width / 2}" ry="${height / 2}"${transform} ${paint}/>`;
  }
  if (layer.kind === "image") {
    if (layer.maskFill || layer.mask || layer.sourceCrop) {
      const clipped = await writeSvgClip(layer, index);
      if (clipped) return clipped;
      warnings.push(`${name}: unsupported image mask or crop was not retained in SVG export.`);
    }
    return `<image ${bounds}${transform} preserveAspectRatio="none" href="${layer.src}"/>`;
  }
  if (layer.kind === "path") {
    const { width: vbW, height: vbH } = layer.viewBox;
    return `<svg ${bounds}${transform} viewBox="0 0 ${vbW} ${vbH}" preserveAspectRatio="none" overflow="visible"><path aria-label="${escapeXml(name)}" d="${escapeXml(layer.pathData)}" fill="${layer.fill}"/></svg>`;
  }
  if (layer.kind !== "text") return "";
  const base = layer.runs[0]?.style;
  if (!base) return "";
  const fontSize = base.fontSize ?? 16;
  const fill = color(base.fill) ?? "#000000";
  const anchor = layer.align === "center" ? "middle" : layer.align === "right" ? "end" : "start";
  const anchorX = x + (anchor === "middle" ? width / 2 : anchor === "end" ? width : 0);
  const text = layer.runs.map((run) => run.text).join("");
  if (layer.runs.length > 1 || text.includes("\n")) {
    warnings.push(`${name}: SVG text uses the first style and explicit line breaks only.`);
  }
  const typography = `font-size="${fontSize}" font-family="${escapeXml(base.fontFamily ?? "sans-serif")}" font-weight="${escapeXml(base.fontWeight ?? "normal")}" font-style="${escapeXml(base.fontStyle ?? "normal")}" fill="${fill}"`;
  return text
    .split("\n")
    .map(
      (line, i) =>
        `<text x="${anchorX}" y="${y + i * fontSize * (layer.lineHeight ?? 1.2)}" text-anchor="${anchor}" dominant-baseline="hanging" xml:space="preserve" ${typography}${transform}>${escapeXml(line)}</text>`,
    )
    .join("");
}

export async function writeSvg(page: FormatPage, warnings: string[]): Promise<string> {
  const { width, height, background } = page;
  const backdrop = background
    ? `<rect width="${width}" height="${height}" fill="${background}"/>`
    : "";
  const layers: string[] = [];
  for (const [index, layer] of page.layers.entries()) {
    layers.push(await writeLayer(layer, warnings, index));
  }
  return `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${backdrop}${layers.join("")}</svg>`;
}
