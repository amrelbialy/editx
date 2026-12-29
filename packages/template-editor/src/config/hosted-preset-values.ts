import type { ShapeGeometry } from "@editx/engine";
import type { HostedShapeFill, HostedShapeSpec } from "./hosted-preset.types";

const SVG_PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9\s,.\-+eE]*$/;
const SHAPE_KINDS = ["rect", "ellipse", "polygon", "star", "line", "path"];
const IMAGE_MODES = ["crop", "cover", "fit", "tile"];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const isString = (value: unknown): value is string => typeof value === "string";

export const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const isPositiveNumber = (value: unknown): value is number =>
  isFiniteNumber(value) && value > 0;

export function optional(value: unknown, validate: (value: unknown) => boolean): boolean {
  return value === undefined || validate(value);
}

export function optionalFields(
  value: Record<string, unknown>,
  fields: readonly string[],
  validate: (value: unknown) => boolean,
): boolean {
  return fields.every((field) => optional(value[field], validate));
}

export function isGradient(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value.type === "linear" || value.type === "radial") &&
    optional(value.angle, isFiniteNumber) &&
    Array.isArray(value.stops) &&
    value.stops.length >= 2 &&
    value.stops.every(
      (stop: unknown) =>
        isRecord(stop) &&
        isFiniteNumber(stop.offset) &&
        stop.offset >= 0 &&
        stop.offset <= 1 &&
        isString(stop.color),
    )
  );
}

export function isStroke(value: unknown): boolean {
  return (
    isRecord(value) && isString(value.color) && isFiniteNumber(value.width) && value.width >= 0
  );
}

export function isShapeFill(value: unknown): value is HostedShapeFill {
  if (!isRecord(value) || !optional(value.color, isString)) return false;
  if (value.kind === "color") return true;
  if (value.kind === "gradient") return isGradient(value.gradient);
  return (
    value.kind === "image" &&
    isRecord(value.image) &&
    isString(value.image.src) &&
    /^(https?:\/\/|data:image\/(?:png|jpeg|webp|gif|avif);base64,)/i.test(value.image.src) &&
    optional(value.image.mode, (mode) => IMAGE_MODES.includes(mode as string))
  );
}

export function isShapeSpec(value: unknown): value is HostedShapeSpec {
  if (
    !isRecord(value) ||
    !SHAPE_KINDS.includes(value.kind as string) ||
    !optionalFields(
      value,
      ["sides", "points", "innerDiameter", "cornerRadius", "pointerLength", "pointerWidth"],
      isFiniteNumber,
    ) ||
    !optionalFields(value, ["name", "pathData"], isString)
  ) {
    return false;
  }
  return toShapeGeometry(value as unknown as HostedShapeSpec) !== undefined;
}

/** Normalizes authored shape fields into engine geometry; `undefined` when invalid. */
export function toShapeGeometry(shape: HostedShapeSpec): ShapeGeometry | undefined {
  switch (shape.kind) {
    case "rect":
      return (shape.cornerRadius ?? 0) >= 0
        ? { type: "rect", cornerRadius: shape.cornerRadius ?? 0 }
        : undefined;
    case "ellipse":
      return { type: "ellipse" };
    case "polygon": {
      const sides = shape.sides ?? 5;
      return Number.isInteger(sides) && sides >= 3 ? { type: "polygon", sides } : undefined;
    }
    case "star": {
      const points = shape.points ?? 5;
      const innerDiameter = shape.innerDiameter ?? 0.5;
      const valid =
        Number.isInteger(points) && points >= 2 && innerDiameter >= 0 && innerDiameter <= 1;
      return valid ? { type: "star", points, innerDiameter } : undefined;
    }
    case "line": {
      const pointerLength = shape.pointerLength ?? 15;
      const pointerWidth = shape.pointerWidth ?? 15;
      return pointerLength >= 0 && pointerWidth >= 0
        ? { type: "line", pointerLength, pointerWidth }
        : undefined;
    }
    case "path": {
      const { pathData, viewBox } = shape;
      const valid =
        isString(pathData) &&
        SVG_PATH_DATA.test(pathData) &&
        isRecord(viewBox) &&
        isPositiveNumber(viewBox.width) &&
        isPositiveNumber(viewBox.height);
      return valid
        ? { type: "path", name: shape.name ?? "", pathData, viewBox: { ...viewBox } }
        : undefined;
    }
    default:
      return undefined;
  }
}
