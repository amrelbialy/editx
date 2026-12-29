import type { ShapeType } from "@editx/engine";
import type { ShapePreset } from "./preset.types";
import { normalizeShapePresetGeometry } from "./shape-geometry-options";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isString(value: unknown): value is string {
  return typeof value === "string";
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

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

const SHAPE_KINDS = {
  rect: true,
  ellipse: true,
  polygon: true,
  star: true,
  line: true,
  path: true,
} satisfies Record<ShapeType, true>;

function hasShapeFields(value: unknown): value is ShapePreset["shape"] {
  return (
    isRecord(value) &&
    isString(value.kind) &&
    Object.getOwnPropertyDescriptor(SHAPE_KINDS, value.kind) !== undefined &&
    optionalFields(
      value,
      ["sides", "points", "innerDiameter", "cornerRadius", "pointerLength", "pointerWidth"],
      isFiniteNumber,
    ) &&
    optionalFields(value, ["name", "pathData"], isString) &&
    optional(
      value.viewBox,
      (box) => isRecord(box) && isPositiveNumber(box.width) && isPositiveNumber(box.height),
    )
  );
}

export function isShape(value: unknown): boolean {
  if (!hasShapeFields(value)) return false;
  normalizeShapePresetGeometry(value);
  return true;
}

function isImageSource(value: unknown): boolean {
  return (
    isString(value) && /^(https?:\/\/|data:image\/(?:png|jpeg|webp|gif|avif);base64,)/i.test(value)
  );
}

export function isShapeFill(value: unknown): boolean {
  if (!isRecord(value) || !optional(value.color, isString)) return false;
  const { kind, gradient, image } = value;
  if (kind === "color") return gradient === undefined && image === undefined;
  if (kind === "gradient") return isGradient(gradient) && image === undefined;
  return (
    kind === "image" &&
    gradient === undefined &&
    isRecord(image) &&
    isImageSource(image.src) &&
    optional(image.mode, (mode) => ["crop", "cover", "fit", "tile"].some((item) => item === mode))
  );
}

export function hasPresetIdentity(value: Record<string, unknown>): boolean {
  return isString(value.id) && isString(value.label) && optional(value.thumbnailUrl, isString);
}
