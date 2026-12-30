import { color, type Layer, num, validFrame } from "./format-model";
import { pathInViewport, readPathCommands, writePathCommands } from "./vector-path";

type PathLayer = Extract<Layer, { kind: "path" }>;

export function readSvgPath(
  node: Element,
  pageBox: number[],
  warn: (message: string) => void,
): PathLayer | undefined {
  const [left, top, pageWidth, pageHeight] = pageBox;
  const nested = node.localName === "svg";
  const path = nested ? node.firstElementChild : node;
  if (
    path?.localName !== "path" ||
    path.namespaceURI !== node.namespaceURI ||
    path.childElementCount ||
    (nested &&
      (node.childElementCount !== 1 || node.getAttribute("preserveAspectRatio") !== "none")) ||
    (nested && path.hasAttribute("transform")) ||
    [
      "style",
      "class",
      "clip-path",
      "mask",
      "filter",
      "opacity",
      "fill-opacity",
      "display",
      "visibility",
    ].some((attribute) => [node, path].some((element) => element.hasAttribute(attribute)))
  )
    return;
  const name = path.getAttribute("aria-label") ?? path.getAttribute("id") ?? "<path>";
  const fill = color(path.getAttribute("fill") ?? "#000000");
  const rule = path.getAttribute("fill-rule");
  if (!fill || ![null, "evenodd", "nonzero"].includes(rule)) return;
  const x = nested ? num(node, "x") - left : 0;
  const y = nested ? num(node, "y") - top : 0;
  const width = nested ? num(node, "width") : pageWidth;
  const height = nested ? num(node, "height") : pageHeight;
  const transform = node.getAttribute("transform");
  const rotation = transform
    ?.match(/^rotate\(([^()]+)\)$/)?.[1]
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (
    transform &&
    (!rotation ||
      rotation.length !== 3 ||
      !rotation.every(Number.isFinite) ||
      Math.abs(rotation[1] - (x + left + width / 2)) > 1e-6 ||
      Math.abs(rotation[2] - (y + top + height / 2)) > 1e-6)
  )
    return;
  const frame = { x, y, width, height, rotation: rotation?.[0] };
  const box = nested
    ? node
        .getAttribute("viewBox")
        ?.trim()
        .split(/[\s,]+/)
        .map(Number)
    : pageBox;
  if (
    !validFrame(frame) ||
    !box ||
    box.length !== 4 ||
    !validFrame({ x: box[0], y: box[1], width: box[2], height: box[3] })
  )
    return;
  const d = path.getAttribute("d") ?? "";
  const commands =
    nested &&
    node.getAttribute("overflow") === "visible" &&
    box[0] === 0 &&
    box[1] === 0 &&
    readPathCommands(d);
  const pathData = commands ? writePathCommands(commands) : pathInViewport(d, box);
  if (!pathData) return;
  if (rule === "evenodd") warn(`${name}: SVG even-odd fill was imported using nonzero winding.`);
  if (path.hasAttribute("stroke")) warn(`${name}: vector path outline was not retained.`);
  return {
    ...frame,
    name,
    kind: "path",
    fill,
    pathData,
    viewBox: { width: box[2], height: box[3] },
  };
}
