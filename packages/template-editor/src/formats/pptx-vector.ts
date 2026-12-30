import { child, color, num } from "./format-model";
import { REL } from "./pptx-package";
import { pathInViewport } from "./vector-path";

const SVG = "http://www.w3.org/2000/svg";
const SVG_BLIP = "http://schemas.microsoft.com/office/drawing/2016/SVG/main";
const XMLNS = "http://www.w3.org/2000/xmlns/";
const VECTOR_LIMIT = 64 * 1024;
const edges = ["l", "t", "r", "b"];

export function svgBlipPath(
  fill: Element | undefined,
  media: Map<string, string>,
): string | undefined {
  const blip = child(fill, "blip");
  const list = child(blip, "extLst");
  for (const extension of list?.children ?? []) {
    const svg = child(extension, "svgBlip");
    const id = svg?.getAttributeNS(REL, "embed");
    const path = id && media.get(id);
    if (svg?.namespaceURI === SVG_BLIP && path && /^ppt\/media\/[\w.-]+\.svg$/i.test(path)) {
      return path;
    }
  }
}

export function isSvgVectorPart(name: string, size: number): boolean {
  return size <= VECTOR_LIMIT && /^ppt\/media\/[\w.-]+\.svg$/i.test(name);
}

function rectangularPath(geometry: Element | undefined): boolean {
  const paths = child(geometry, "pathLst");
  const path = child(paths, "path");
  if (
    !path ||
    paths?.childElementCount !== 1 ||
    ![null, "norm"].includes(path.getAttribute("fill"))
  )
    return false;
  const width = num(path, "w");
  const height = num(path, "h");
  const segments = Array.from(path.children);
  if (!(width > 0 && height > 0) || ![5, 6].includes(segments.length)) return false;
  if (segments.pop()?.localName !== "close") return false;
  const corners = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
    [0, 0],
  ];
  return segments.every((segment, index) => {
    const point = child(segment, "pt");
    return (
      segment.localName === (index === 0 ? "moveTo" : "lnTo") &&
      num(point, "x", Number.NaN) === corners[index][0] &&
      num(point, "y", Number.NaN) === corners[index][1]
    );
  });
}

function hasPlainFrame(properties: Element | undefined, fill: Element): boolean {
  const stretch = child(fill, "stretch");
  const destination = child(stretch, "fillRect");
  return (
    (child(properties, "prstGeom")?.getAttribute("prst") === "rect" ||
      rectangularPath(child(properties, "custGeom"))) &&
    !!stretch &&
    !child(fill, "tile") &&
    !child(fill, "srcRect") &&
    !["0", "false"].includes(fill.getAttribute("rotWithShape") ?? "") &&
    child(fill, "blip")?.childElementCount === 1 &&
    edges.every((edge) => num(destination, edge) === 0)
  );
}

function allowed(node: Element, attrs: string): boolean {
  const names = attrs.split(" ");
  return (
    node.namespaceURI === SVG &&
    Array.from(node.attributes).every(
      (attribute) =>
        attribute.namespaceURI === XMLNS ||
        (attribute.namespaceURI === null && names.includes(attribute.name)),
    )
  );
}

export function readSvgVector(
  bytes: Uint8Array | undefined,
  properties: Element | undefined,
  fill: Element,
) {
  if (!bytes || !hasPlainFrame(properties, fill)) return;
  const xml = new TextDecoder().decode(bytes);
  if (/<!DOCTYPE|<\?xml-stylesheet/i.test(xml)) return;
  const root = new DOMParser().parseFromString(xml, "application/xml").documentElement;
  if (
    root.localName !== "svg" ||
    !allowed(
      root,
      "width height viewBox fill style preserveAspectRatio version zoomAndPan contentScriptType contentStyleType",
    ) ||
    ![null, "none"].includes(root.getAttribute("fill")) ||
    ![null, "fill: none"].includes(root.getAttribute("style")) ||
    ![null, "xMidYMid meet"].includes(root.getAttribute("preserveAspectRatio")) ||
    root.childElementCount !== 1
  )
    return;
  const group = child(root, "g");
  if (group && (group.childElementCount !== 1 || !allowed(group, "id"))) return;
  const path = child(group ?? root, "path");
  if (!path || path.childElementCount || !allowed(path, "id d fill fill-rule clip-rule")) return;
  const fillColor = color(path.getAttribute("fill"));
  const box = root
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const rule = path.getAttribute("fill-rule");
  if (
    !fillColor ||
    !box ||
    box.length !== 4 ||
    !box.every((value) => Number.isFinite(value) && Math.abs(value) <= 100_000) ||
    !(box[2] > 0 && box[3] > 0) ||
    num(root, "width", box[2]) !== box[2] ||
    num(root, "height", box[3]) !== box[3] ||
    ![null, "nonzero", "evenodd"].includes(rule)
  )
    return;
  const pathData = pathInViewport(path.getAttribute("d") ?? "", box);
  if (pathData)
    return {
      pathData,
      viewBox: { width: box[2], height: box[3] },
      fill: fillColor,
      evenOdd: rule === "evenodd",
    };
}
