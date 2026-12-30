import { child, num, type ShapeStroke } from "./format-model";
import { EMU_PER_PIXEL } from "./pptx-transform";

export function hasShapeStroke(line: Element | undefined): line is Element {
  if (!line || child(line, "noFill")) return false;
  const paint = child(line, "solidFill")?.firstElementChild;
  return !(paint?.childElementCount === 1 && num(child(paint, "alpha"), "val", Number.NaN) === 0);
}

export function readShapeStroke(
  line: Element,
  solid: (node: Element | undefined) => string | undefined,
  warn: () => void,
): ShapeStroke | undefined {
  const dash = child(line, "prstDash")?.getAttribute("val");
  const compound = line.getAttribute("cmpd");
  const align = line.getAttribute("algn");
  const width = num(line, "w") / EMU_PER_PIXEL;
  const paint = child(line, "solidFill")?.firstElementChild;
  if (
    !(width > 0 && Number.isFinite(width)) ||
    (dash && dash !== "solid") ||
    child(line, "custDash") ||
    (compound && compound !== "sng") ||
    (align && align !== "ctr") ||
    ["headEnd", "tailEnd"].some((name) => {
      const type = child(line, name)?.getAttribute("type");
      return type && type !== "none";
    }) ||
    paint?.childElementCount
  ) {
    warn();
    return;
  }
  const color = solid(line);
  if (!color) {
    warn();
    return;
  }
  return { color, width };
}
