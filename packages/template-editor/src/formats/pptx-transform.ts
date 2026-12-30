import { child, num } from "./format-model";

type Mapping = { a: number; b: number; c: number; d: number; x: number; y: number };

export const slideMapping: Mapping = { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
export const EMU_PER_PIXEL = 9525;

function rotation(node: Element | undefined) {
  const radians = (num(node, "rot") * Math.PI) / 10800000;
  return { cos: Math.cos(radians), sin: Math.sin(radians) };
}

function point(map: Mapping, x: number, y: number) {
  return { x: map.x + map.a * x + map.c * y, y: map.y + map.b * x + map.d * y };
}

export function readFrame(node: Element | undefined, map: Mapping) {
  const off = child(node, "off");
  const ext = child(node, "ext");
  const w = num(ext, "cx");
  const h = num(ext, "cy");
  const center = point(map, num(off, "x") + w / 2, num(off, "y") + h / 2);
  const { cos, sin } = rotation(node);
  const ux = map.a * cos + map.c * sin;
  const uy = map.b * cos + map.d * sin;
  const vx = map.c * cos - map.a * sin;
  const vy = map.d * cos - map.b * sin;
  const sx = Math.hypot(ux, uy);
  const sy = Math.hypot(vx, vy);
  const width = (w * sx) / EMU_PER_PIXEL;
  const height = (h * sy) / EMU_PER_PIXEL;
  return {
    frame: {
      x: center.x / EMU_PER_PIXEL - width / 2,
      y: center.y / EMU_PER_PIXEL - height / 2,
      width,
      height,
      rotation: (Math.atan2(uy, ux) * 180) / Math.PI,
    },
    skewed: Math.abs(ux * vx + uy * vy) > 1e-8 * sx * sy,
  };
}

export function groupMapping(transform: Element | undefined, map: Mapping): Mapping | undefined {
  const off = child(transform, "off");
  const ext = child(transform, "ext");
  const childOff = child(transform, "chOff");
  const childExt = child(transform, "chExt");
  const w = num(ext, "cx");
  const h = num(ext, "cy");
  const childW = num(childExt, "cx");
  const childH = num(childExt, "cy");
  const sx = w / childW;
  const sy = h / childH;
  if (!(sx > 0) || !(sy > 0) || !Number.isFinite(sx * sy)) return;
  const center = point(map, num(off, "x") + w / 2, num(off, "y") + h / 2);
  const { cos, sin } = rotation(transform);
  const a = (map.a * cos + map.c * sin) * sx;
  const b = (map.b * cos + map.d * sin) * sx;
  const c = (map.c * cos - map.a * sin) * sy;
  const d = (map.d * cos - map.b * sin) * sy;
  const childX = num(childOff, "x") + childW / 2;
  const childY = num(childOff, "y") + childH / 2;
  return {
    a,
    b,
    c,
    d,
    x: center.x - a * childX - c * childY,
    y: center.y - b * childX - d * childY,
  };
}

export function hasFlip(transform: Element | undefined): boolean {
  return ["flipH", "flipV"].some((key) =>
    ["1", "true"].includes(transform?.getAttribute(key) ?? ""),
  );
}
