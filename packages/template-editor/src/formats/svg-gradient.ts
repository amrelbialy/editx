import type { GradientFill } from "@editx/engine";
import { color } from "./format-model";
import { SVG_NS } from "./svg-document";

export function readSvgGradients(root: Element): Map<string, GradientFill> {
  const gradients = new Map<string, GradientFill>();
  for (const node of root.getElementsByTagName("*")) {
    const type =
      node.localName === "linearGradient"
        ? "linear"
        : node.localName === "radialGradient"
          ? "radial"
          : null;
    const id = node.getAttribute("id");
    if (
      node.namespaceURI !== SVG_NS ||
      !type ||
      !id ||
      ![null, "objectBoundingBox"].includes(node.getAttribute("gradientUnits")) ||
      ![null, "pad"].includes(node.getAttribute("spreadMethod")) ||
      ["href", "xlink:href", "gradientTransform", "style", "class"].some((key) =>
        node.hasAttribute(key),
      )
    )
      continue;
    const expected =
      type === "linear" ? { x1: 0, y1: 0, x2: 1, y2: 0 } : { cx: 0.5, cy: 0.5, r: 0.5 };
    const coordinates = Object.entries(expected).map(([key, fallback]) => {
      const value = node.getAttribute(key);
      return value === null ? fallback : fraction(value);
    });
    if (coordinates.some((value) => !Number.isFinite(value))) continue;
    const [x1, y1, x2, y2] = coordinates;
    if (
      type === "linear" &&
      !(x1 === 0 && x2 === 1 && y1 === y2) &&
      !(x1 === x2 && y1 === 0 && y2 === 1) &&
      !(x1 === 1 && x2 === 0 && y1 === y2) &&
      !(x1 === x2 && y1 === 1 && y2 === 0)
    )
      continue;
    if (
      type === "radial" &&
      (coordinates.some((value) => value !== 0.5) ||
        ["fx", "fy", "fr"].some((key) => node.hasAttribute(key)))
    )
      continue;
    const stops: GradientFill["stops"] = [];
    for (const stop of node.children) {
      const offset = fraction(stop.getAttribute("offset") ?? "0");
      const fill = color(stop.getAttribute("stop-color") ?? "#000");
      if (
        stop.namespaceURI !== SVG_NS ||
        stop.localName !== "stop" ||
        !Number.isFinite(offset) ||
        !fill ||
        ![null, "1", "100%"].includes(stop.getAttribute("stop-opacity")) ||
        stop.hasAttribute("style") ||
        stop.hasAttribute("class")
      )
        break;
      stops.push({
        offset: Math.max(stops[stops.length - 1]?.offset ?? 0, Math.min(1, offset)),
        color: fill,
      });
    }
    if (stops.length !== node.childElementCount || stops.length < 2) continue;
    const angle = type === "radial" ? 0 : (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    gradients.set(id, { type, angle, stops });
  }
  return gradients;
}

function fraction(value: string): number {
  const match = value.trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+))(%)?$/);
  return match ? Number(match[1]) / (match[2] ? 100 : 1) : NaN;
}
