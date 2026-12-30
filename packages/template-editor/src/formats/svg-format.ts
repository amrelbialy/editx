import {
  color,
  escapeXml,
  type FormatDesign,
  type FormatPage,
  type ImportGroup,
  type Layer,
  MAX_LAYERS,
  num,
  rasterDataUrl,
  validFrame,
} from "./format-model";
import { readSvgDocument, SVG_NS } from "./svg-document";
import { svgRotation } from "./svg-frame";
import { readSvgGradients } from "./svg-gradient";
import { readSvgClip, svgBounds, writeSvgClip } from "./svg-image-clip";
import { readSvgText } from "./svg-text";
import { identity, svgTransform, transformSvgLayer } from "./svg-transform";
import { readSvgPath } from "./svg-vector";
import { svgGradient, svgTypography } from "./svg-write-styles";

export function readSvg(xml: string): FormatDesign {
  const { root, x: left, y: top, width, height } = readSvgDocument(xml);
  const layers: Layer[] = [];
  const warnings: string[] = [];
  const gradients = readSvgGradients(root);
  const rootTransform = svgTransform(identity, root.getAttribute("transform"));
  if (!rootTransform) warnings.push("Unsupported SVG root transform was not retained.");
  if (
    ["style", "class", "stroke", "font-family", "opacity"].some((key) => root.hasAttribute(key))
  ) {
    warnings.push("Some SVG root styles were not retained.");
  }
  if (root.childElementCount > MAX_LAYERS)
    throw new Error("This SVG has too many top-level elements.");
  function visit(
    node: Element,
    parent: typeof identity,
    inheritedFill: string,
    groups: readonly ImportGroup[],
  ) {
    const tag = node.localName;
    if (
      node.namespaceURI !== SVG_NS ||
      ["title", "desc", "metadata", "defs"].includes(tag) ||
      node.getAttribute("display") === "none" ||
      node.getAttribute("visibility") === "hidden"
    )
      return;
    const name = node.getAttribute("aria-label") ?? node.getAttribute("id") ?? `<${tag}>`;
    const warn = (message: string) => warnings.push(message);
    const rawFill = node.getAttribute("fill") ?? inheritedFill;
    const ref = rawFill
      .trim()
      .match(/^url\(#[\w.-]+\)$/)?.[0]
      .slice(5, -1);
    const gradient = ref ? gradients.get(ref) : undefined;
    const fill = color(rawFill) ?? gradient?.stops[0]?.color;
    const matrix = tag === "svg" ? parent : svgTransform(parent, node.getAttribute("transform"));
    if (!matrix) {
      warn(`${name}: unsupported SVG transform; skipped.`);
      return;
    }
    const append = (layer: Layer | undefined, reason: string) => {
      const transformed = layer && validFrame(layer) && transformSvgLayer(layer, matrix, left, top);
      if (transformed) {
        if (layers.length >= MAX_LAYERS) throw new Error("This SVG has too many editable layers.");
        layers.push(groups.length ? { ...transformed, groups } : transformed);
      } else warn(`${name}: ${reason}; skipped.`);
    };
    if (tag === "g") {
      if (
        [
          "clip-path",
          "mask",
          "filter",
          "style",
          "class",
          "opacity",
          "stroke",
          "fill-opacity",
          "font-family",
        ].some((key) => node.hasAttribute(key))
      ) {
        warn(`${name}: SVG group styling was not retained.`);
      }
      const ancestry = [...groups, { name }];
      for (const child of node.children) visit(child, matrix, rawFill, ancestry);
      return;
    }
    if (tag === "svg" && node.firstElementChild?.localName === "defs") {
      append(readSvgClip(node, left, top), "unsupported SVG image clip or transform");
      return;
    }
    if (tag === "path" || tag === "svg") {
      const pathNode = tag === "path" ? node.cloneNode(false) : node;
      if (!(pathNode instanceof Element)) return;
      if (tag === "path") {
        if (node.childElementCount || !fill) {
          warn(`${name}: unsupported SVG vector path or styling; skipped.`);
          return;
        }
        pathNode.removeAttribute("transform");
        pathNode.setAttribute("fill", fill);
      }
      const path = readSvgPath(pathNode, [left, top, width, height], warn);
      if (path && tag === "path" && gradient) {
        warn(`${name}: SVG path gradient was approximated using its first stop.`);
      }
      append(path, "unsupported SVG vector path, styling, or transform");
      return;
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
    const x = num(node, "x") - left;
    const y = num(node, "y") - top;
    const frame = { x, y, width: num(node, "width"), height: num(node, "height") };
    const src =
      node.getAttribute("href") ?? node.getAttributeNS("http://www.w3.org/1999/xlink", "href");
    let layer: Layer | undefined;
    if (tag === "rect" && fill) {
      layer = { ...frame, name, kind: "rect", fill, gradient };
    } else if (ellipseRadii && fill) {
      const rx = num(node, tag === "circle" ? "r" : "rx");
      const ry = num(node, tag === "circle" ? "r" : "ry");
      layer = {
        name,
        kind: "ellipse",
        fill,
        gradient,
        width: rx * 2,
        height: ry * 2,
        x: num(node, "cx") - left - rx,
        y: num(node, "cy") - top - ry,
      };
    } else if (tag === "image" && rasterDataUrl(src)) {
      layer = { ...frame, name, kind: "image", src };
    } else if (tag === "text" && fill && !gradient) {
      layer = readSvgText(node, name, x, y, width, fill, warn);
    }
    if (gradient?.type === "radial" && (layer?.kind === "rect" || layer?.kind === "ellipse")) {
      warn(`${name}: SVG radial gradient geometry was approximated.`);
    }
    append(layer, "unsupported SVG element, geometry, or transform");
  }
  for (const node of root.children) {
    visit(node, rootTransform ?? identity, root.getAttribute("fill") ?? "#000000", []);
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
    const id = `editx-gradient-${index}`;
    const definition = layer.gradient
      ? `<defs>${svgGradient(layer.gradient, id, layer)}</defs>`
      : "";
    const paint = `fill="${layer.gradient ? `url(#${id})` : (layer.fill ?? "none")}"${stroke}`;
    const shape =
      layer.kind === "rect"
        ? `<rect ${bounds}${transform} ${paint}/>`
        : `<ellipse cx="${x + width / 2}" cy="${y + height / 2}" rx="${width / 2}" ry="${height / 2}"${transform} ${paint}/>`;
    return definition + shape;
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
  const anchor = layer.align === "center" ? "middle" : layer.align === "right" ? "end" : "start";
  const anchorX = x + (anchor === "middle" ? width / 2 : anchor === "end" ? width : 0);
  const text = layer.runs.map((run) => run.text).join("");
  const typography = svgTypography(base);
  if (!text.includes("\n") && layer.runs.length > 1) {
    const spans = layer.runs
      .map(({ text, style }) => `<tspan ${svgTypography(style)}>${escapeXml(text)}</tspan>`)
      .join("");
    return `<text x="${anchorX}" y="${y}" text-anchor="${anchor}" dominant-baseline="hanging" xml:space="preserve" ${typography}${transform}>${spans}</text>`;
  }
  if (text.includes("\n")) warnings.push(`${name}: SVG multiline text uses the first style.`);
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
  let groups: NonNullable<Layer["groups"]> = [];
  for (const [index, layer] of page.layers.entries()) {
    const next = layer.groups ?? [];
    let common = 0;
    while (groups[common] && groups[common] === next[common]) common++;
    layers.push("</g>".repeat(groups.length - common));
    for (const group of next.slice(common)) {
      const transform = group.transform ? ` transform="${escapeXml(group.transform)}"` : "";
      layers.push(`<g aria-label="${escapeXml(group.name)}"${transform}>`);
    }
    groups = next;
    layers.push(await writeLayer(layer, warnings, index));
  }
  layers.push("</g>".repeat(groups.length));
  return `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${backdrop}${layers.join("")}</svg>`;
}
