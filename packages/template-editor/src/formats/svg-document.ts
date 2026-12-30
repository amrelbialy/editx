import { parseXml, rasterDataUrl, validFrame } from "./format-model";

export const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const MAX_NODES = 5_000;
const MAX_DEPTH = 32;

export function readSvgDocument(xml: string) {
  const root = parseXml(xml, "svg", SVG_NS);
  if (Array.from(root.ownerDocument.childNodes).some(({ nodeType }) => nodeType === 7)) {
    throw new Error("SVG processing instructions are not supported.");
  }
  const stack = [{ element: root, depth: 1 }];
  let count = 1;
  while (stack.length) {
    const next = stack.pop();
    if (!next) break;
    const { element, depth } = next;
    if (depth > MAX_DEPTH) throw new Error("This SVG is nested too deeply.");
    if (
      ["script", "foreignobject"].includes(element.localName.toLowerCase()) ||
      Array.from(element.attributes).some(({ localName }) => /^on/i.test(localName))
    ) {
      throw new Error("SVG scripts, event handlers, and foreignObject are not supported.");
    }
    for (const child of element.childNodes) {
      if (child.nodeType === 7) throw new Error("SVG processing instructions are not supported.");
      if (++count > MAX_NODES) throw new Error("This SVG has too many nodes.");
      if (child instanceof Element) stack.push({ element: child, depth: depth + 1 });
    }
  }
  const dimension = (key: string) => Number(root.getAttribute(key)?.trim().replace(/px$/, ""));
  const viewBox = root
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (viewBox && (viewBox.length !== 4 || !viewBox.every(Number.isFinite))) {
    throw new Error("Invalid SVG viewBox.");
  }
  const [x, y, width, height] = viewBox ?? [0, 0, dimension("width"), dimension("height")];
  if (!validFrame({ x, y, width, height })) {
    throw new Error("SVG requires a valid viewBox or pixel dimensions.");
  }
  return { root, x, y, width, height };
}

const rasterElements = new Set(
  `svg g defs title desc path rect circle ellipse line polyline polygon image text tspan
  linearGradient radialGradient stop clipPath mask filter feGaussianBlur feOffset feBlend
  feColorMatrix feComposite feFlood feMerge feMergeNode feDropShadow`.split(/\s+/),
);

export function validateSvgRasterTree(root: Element) {
  for (const element of [root, ...Array.from(root.getElementsByTagName("*"))]) {
    if (element.namespaceURI !== SVG_NS || !rasterElements.has(element.localName)) {
      throw new Error(`Cannot import SVG as an image: unsupported element <${element.localName}>.`);
    }
    for (const { localName, namespaceURI, value } of element.attributes) {
      if (namespaceURI === "http://www.w3.org/2000/xmlns/") continue;
      if (namespaceURI === "http://www.w3.org/XML/1998/namespace" && localName === "space")
        continue;
      if (localName === "href" && (namespaceURI === null || namespaceURI === XLINK_NS)) {
        if (element.localName === "image" && rasterDataUrl(value)) continue;
        throw new Error("Cannot import SVG as an image: linked resources are not supported.");
      }
      if (
        namespaceURI !== null ||
        localName === "style" ||
        (/(?:url\s*\(|\\|\/\*)/i.test(value) && !/^url\(#[\w.-]+\)$/.test(value))
      ) {
        throw new Error("Cannot import SVG as an image: unsupported styling or linked resources.");
      }
    }
  }
}
