import { type Frame, num, validFrame } from "./format-model";

export function svgRotation({ x, y, width, height, rotation }: Frame): string {
  return rotation ? ` transform="rotate(${rotation} ${x + width / 2} ${y + height / 2})"` : "";
}

export function readSvgFrame(node: Element, left: number, top: number): Frame | undefined {
  const x = num(node, "x") - left;
  const y = num(node, "y") - top;
  const width = num(node, "width");
  const height = num(node, "height");
  const transform = node.getAttribute("transform");
  const rotation = transform
    ?.match(/^rotate\(([^()]+)\)$/)?.[1]
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (
    transform !== null &&
    (!rotation ||
      rotation.length !== 3 ||
      !rotation.every(Number.isFinite) ||
      Math.abs(rotation[1] - (x + left + width / 2)) > 1e-6 ||
      Math.abs(rotation[2] - (y + top + height / 2)) > 1e-6)
  )
    return;
  const frame = { x, y, width, height, rotation: rotation?.[0] };
  if (validFrame(frame)) return frame;
}
