import type { TextRun } from "@editx/engine";
import { color, type Layer, num } from "./format-model";

export function readSvgText(
  node: Element,
  name: string,
  x: number,
  y: number,
  pageWidth: number,
  fill: string,
  warn: (message: string) => void,
): Layer | undefined {
  const runs: TextRun[] = [];
  function read(element: Element, inherited: TextRun["style"], preserve = false) {
    const space = element.getAttribute("xml:space");
    if (space === "preserve" || space === "default") preserve = space === "preserve";
    const textFill = color(element.getAttribute("fill"));
    const fontSize = num(element, "font-size", inherited.fontSize);
    const style = {
      ...inherited,
      fontSize: Number.isFinite(fontSize) && fontSize > 0 ? fontSize : inherited.fontSize,
      fill: textFill ?? inherited.fill,
      fontFamily: element.getAttribute("font-family") ?? inherited.fontFamily,
      fontWeight: element.getAttribute("font-weight") ?? inherited.fontWeight,
      fontStyle: element.getAttribute("font-style") ?? inherited.fontStyle,
    };
    if (
      (element !== node &&
        ["x", "y", "dx", "dy", "rotate", "style", "class", "opacity"].some((attr) =>
          element.hasAttribute(attr),
        )) ||
      (element.hasAttribute("fill") && !textFill) ||
      fontSize !== style.fontSize ||
      element.hasAttribute("textLength")
    ) {
      warn(`${name}: SVG span positioning or styling was approximated.`);
    }
    for (const child of element.childNodes) {
      if (child.nodeType === 3 || child.nodeType === 4) {
        const text = preserve ? child.textContent : child.textContent?.replace(/\s+/g, " ");
        if (text) runs.push({ text, style });
      } else if (child instanceof Element) {
        if (child.localName === "tspan" && child.namespaceURI === node.namespaceURI) {
          read(child, style, preserve);
        } else {
          warn(`${name}: unsupported SVG text element <${child.localName}> was skipped.`);
        }
      }
    }
  }
  read(node, { fill, fontSize: 16 });
  if (!runs.some(({ text }) => text.trim())) return;
  const visibleRuns = runs.filter(({ text }) => text.length > 0);
  if (node.getAttribute("xml:space") !== "preserve") {
    let previousSpace = true;
    for (const run of visibleRuns) {
      if (previousSpace) run.text = run.text.trimStart();
      if (run.text) previousSpace = run.text.endsWith(" ");
    }
    for (let index = visibleRuns.length - 1; index >= 0; index--) {
      const run = visibleRuns[index];
      run.text = run.text.trimEnd();
      if (run.text) break;
      visibleRuns.pop();
    }
  }
  const size = Math.max(...visibleRuns.map(({ style }) => style.fontSize ?? 16));
  const anchor = node.getAttribute("text-anchor");
  const align = anchor === "middle" ? "center" : anchor === "end" ? "right" : "left";
  const width = Math.max(
    pageWidth - x,
    visibleRuns.reduce((sum, { text, style }) => sum + text.length * (style.fontSize ?? 16), 0),
  );
  return {
    kind: "text",
    name,
    align,
    x: x - (align === "center" ? width / 2 : align === "right" ? width : 0),
    y: node.getAttribute("dominant-baseline") === "hanging" ? y : y - size * 0.8,
    width,
    height: size * 1.5,
    runs: visibleRuns.filter(({ text }) => text.length > 0),
  };
}
