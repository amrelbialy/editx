import type { TextPreset, TextPresetRunStyle } from "./preset.types";
import {
  hasPresetIdentity,
  isFiniteNumber,
  isGradient,
  isPositiveNumber,
  isRecord,
  isShape,
  isShapeFill,
  isString,
  isStroke,
  optional,
  optionalFields,
} from "./preset-catalog-values";

const layoutFields = ["x", "y", "width", "height", "rotation"] as const;
const transforms = ["none", "uppercase", "lowercase", "capitalize"];

function isLayout(value: unknown): boolean {
  return (
    isRecord(value) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isPositiveNumber(value.width) &&
    isPositiveNumber(value.height) &&
    optional(value.rotation, isFiniteNumber)
  );
}

function isPadding(value: unknown): boolean {
  return (
    isFiniteNumber(value) ||
    (isRecord(value) && optionalFields(value, ["top", "right", "bottom", "left"], isFiniteNumber))
  );
}

function isBackgroundBox(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.color) &&
    optional(value.cornerRadius, isFiniteNumber) &&
    optional(value.padding, isPadding) &&
    optional(value.stroke, isStroke) &&
    optional(
      value.shadow,
      (shadow) =>
        isRecord(shadow) &&
        isString(shadow.color) &&
        isFiniteNumber(shadow.offsetX) &&
        isFiniteNumber(shadow.offsetY) &&
        isFiniteNumber(shadow.blur),
    )
  );
}

const isTransform = (value: unknown) => transforms.some((transform) => transform === value);
const runFields = {
  fontSizeScale: isPositiveNumber,
  fontFamily: isString,
  fontWeight: isString,
  fontStyle: isString,
  fill: isString,
  fillGradient: isGradient,
  letterSpacing: isFiniteNumber,
  textDecoration: isString,
  transform: isTransform,
  textTransform: isTransform,
  textStrokeColor: isString,
  textStrokeWidth: isFiniteNumber,
  textShadowColor: isString,
  textShadowBlur: isFiniteNumber,
  textShadowOffsetX: isFiniteNumber,
  textShadowOffsetY: isFiniteNumber,
  backgroundColor: isString,
  backgroundOpacity: isFiniteNumber,
  backgroundCornerRadius: isFiniteNumber,
  backgroundPadding: isPadding,
} satisfies Record<keyof TextPresetRunStyle, (value: unknown) => boolean>;

function hasRunStyle(value: Record<string, unknown>, nullable: boolean): boolean {
  return Object.entries(runFields).every(([field, validate]) =>
    optional(value[field], (property) => (nullable && property === null) || validate(property)),
  );
}

function isRunOverride(value: unknown): boolean {
  return (
    isRecord(value) &&
    isFiniteNumber(value.start) &&
    isFiniteNumber(value.end) &&
    isRecord(value.style) &&
    hasRunStyle(value.style, true)
  );
}

function isTextBlock(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.text) &&
    (layoutFields.every((field) => value[field] === undefined) || isLayout(value)) &&
    hasRunStyle(value, false) &&
    optional(value.lineHeight, isPositiveNumber) &&
    optional(value.align, (align) => align === "left" || align === "center" || align === "right") &&
    optional(value.backgroundBox, isBackgroundBox) &&
    optional(
      value.curve,
      (curve) =>
        isRecord(curve) &&
        isPositiveNumber(curve.radius) &&
        (curve.direction === "up" || curve.direction === "down"),
    ) &&
    optional(
      value.runOverrides,
      (overrides) => Array.isArray(overrides) && overrides.every(isRunOverride),
    )
  );
}

function isCompositionElement(value: unknown): boolean {
  if (!isRecord(value) || !isLayout(value.layout)) return false;
  if (value.kind === "text") {
    return (
      Number.isSafeInteger(value.block) &&
      optional(value.widthMode, (mode) => mode === "auto" || mode === "fixed")
    );
  }
  return (
    value.kind === "shape" &&
    isShape(value.shape) &&
    isShapeFill(value.fill) &&
    optional(value.stroke, isStroke) &&
    optional(value.opacity, isFiniteNumber)
  );
}

export function isTextPreset(value: unknown): value is TextPreset {
  return (
    isRecord(value) &&
    hasPresetIdentity(value) &&
    optional(value.group, (group) => typeof group === "boolean") &&
    Array.isArray(value.blocks) &&
    value.blocks.length > 0 &&
    value.blocks.every(isTextBlock) &&
    optional(
      value.composition,
      (composition) =>
        isRecord(composition) &&
        Array.isArray(composition.elements) &&
        composition.elements.every(isCompositionElement),
    )
  );
}
