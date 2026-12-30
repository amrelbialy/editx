import type PptxGenJS from "pptxgenjs";
import { child, type Frame, type Layer, num } from "./format-model";
import { EMU_PER_PIXEL } from "./pptx-transform";
import { readPathCommands, writePathCommands } from "./vector-path";

type PathLayer = Extract<Layer, { kind: "path" }>;
const drawingVerbs = new Map([
  ["moveTo", "M"],
  ["lnTo", "L"],
  ["cubicBezTo", "C"],
  ["close", "Z"],
]);

export function readFreeform(geometry: Element | undefined, frame: Frame): string | undefined {
  const list = child(geometry, "pathLst");
  const path = child(list, "path");
  if (!path || list?.childElementCount !== 1 || ![null, "norm"].includes(path.getAttribute("fill")))
    return;
  const width = num(path, "w");
  const height = num(path, "h");
  if (
    !(width > 0 && height > 0) ||
    !Number.isFinite(width + height) ||
    path.childElementCount > 1024
  )
    return;
  const commands: string[] = [];
  for (const segment of path.children) {
    const verb = drawingVerbs.get(segment.localName);
    if (!verb || segment.childElementCount !== (verb === "C" ? 3 : verb === "Z" ? 0 : 1)) return;
    const points: string[] = [];
    for (const point of segment.children) {
      if (point.localName !== "pt") return;
      const x = (num(point, "x", Number.NaN) / width) * frame.width;
      const y = (num(point, "y", Number.NaN) / height) * frame.height;
      if (![x, y].every((value) => Number.isFinite(value) && Math.abs(value) <= 1_000_000)) return;
      points.push(`${x} ${y}`);
    }
    commands.push(`${verb}${points.join(" ")}`);
  }
  const parsed = readPathCommands(commands.join(" "));
  if (parsed) return writePathCommands(parsed);
}

export function freeformPoints(layer: PathLayer): PptxGenJS.ShapeProps["points"] {
  const commands = readPathCommands(layer.pathData);
  if (!commands) return;
  const sx = layer.width / layer.viewBox.width;
  const sy = layer.height / layer.viewBox.height;
  // PptxGenJS interprets small coordinates as inches and large positive ones as EMU.
  const coord = (px: number) => {
    const emu = Math.round(px * EMU_PER_PIXEL);
    return emu >= 100 ? emu : emu / (96 * EMU_PER_PIXEL);
  };
  return commands.map(({ verb, points }) => {
    if (verb === "Z") return { close: true };
    const pos = ({ x, y }: (typeof points)[number]) => ({ x: coord(x * sx), y: coord(y * sy) });
    if (verb === "C") {
      const [a, b, end] = points.map(pos);
      return { ...end, curve: { type: "cubic", x1: a.x, y1: a.y, x2: b.x, y2: b.y } };
    }
    return { ...pos(points[0]), moveTo: verb === "M" };
  });
}
