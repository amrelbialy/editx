import { type Layer, validFrame } from "./format-model";

type Matrix = [number, number, number, number, number, number];
export const identity: Matrix = [1, 0, 0, 1, 0, 0];

function multiply([a, b, c, d, x, y]: Matrix, [e, f, g, h, u, v]: Matrix): Matrix {
  return [
    a * e + c * f,
    b * e + d * f,
    a * g + c * h,
    b * g + d * h,
    a * u + c * v + x,
    b * u + d * v + y,
  ];
}

export function svgTransform(parent: Matrix, raw: string | null): Matrix | undefined {
  if (!raw?.trim()) return parent;
  let matrix = parent;
  let end = 0;
  for (const match of raw.matchAll(/([a-z]+)\(([^()]*)\)/gi)) {
    if (!/^[\s,]*$/.test(raw.slice(end, match.index))) return;
    end = match.index + match[0].length;
    const args = match[2].trim().split(/[\s,]+/);
    if (!args.every((part) => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(part))) return;
    const values = args.map(Number);
    if (!values.every(Number.isFinite)) return;
    const [x, y, z, d, e, f] = values;
    let next: Matrix;
    switch (match[1]) {
      case "matrix":
        if (values.length !== 6) return;
        next = [x, y, z, d, e, f];
        break;
      case "translate":
        if (values.length > 2) return;
        next = [1, 0, 0, 1, x, y ?? 0];
        break;
      case "scale":
        if (values.length > 2) return;
        next = [x, 0, 0, y ?? x, 0, 0];
        break;
      case "rotate": {
        if (![1, 3].includes(values.length)) return;
        const cos = Math.cos((x * Math.PI) / 180);
        const sin = Math.sin((x * Math.PI) / 180);
        const u = y ?? 0;
        const v = z ?? 0;
        next = [cos, sin, -sin, cos, u - cos * u + sin * v, v - sin * u - cos * v];
        break;
      }
      default:
        return;
    }
    matrix = multiply(matrix, next);
  }
  if (end > 0 && /^\s*$/.test(raw.slice(end))) return matrix;
}

export function transformSvgLayer(
  layer: Layer,
  matrix: Matrix,
  left: number,
  top: number,
): Layer | undefined {
  if (matrix === identity) return layer;
  const cx = layer.x + layer.width / 2 + left;
  const cy = layer.y + layer.height / 2 + top;
  const radians = ((layer.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const [a, b, c, d, tx, ty] = matrix;
  const [u, v, s, t] = multiply(matrix, [cos, sin, -sin, cos, 0, 0]);
  const sx = Math.hypot(u, v);
  const sy = Math.hypot(s, t);
  if (
    u * t - v * s <= 0 ||
    Math.abs(u * s + v * t) > sx * sy * 1e-8 ||
    (layer.kind === "text" && Math.abs(sx - sy) > 1e-8)
  )
    return;
  const width = layer.width * sx;
  const height = layer.height * sy;
  const frame = {
    x: a * cx + c * cy + tx - left - width / 2,
    y: b * cx + d * cy + ty - top - height / 2,
    width,
    height,
    rotation: (Math.atan2(v, u) * 180) / Math.PI,
  };
  if (!validFrame(frame)) return;
  if (layer.kind === "text" && Math.abs(sx - 1) > 1e-8) {
    return {
      ...layer,
      ...frame,
      runs: layer.runs.map(({ text, style }) => ({
        text,
        style: { ...style, fontSize: (style.fontSize ?? 16) * sx },
      })),
    };
  }
  return { ...layer, ...frame };
}
