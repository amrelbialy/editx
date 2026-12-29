import type { HostedTextPreset } from "./hosted-preset.types";
import {
  isFiniteNumber,
  isGradient,
  isPositiveNumber,
  isRecord,
  isShapeFill,
  isShapeSpec,
  isString,
  isStroke,
  optional,
  optionalFields,
} from "./hosted-preset-values";

const LAYOUT_FIELDS = ["x", "y", "width", "height", "rotation"] as const;
const TRANSFORMS = ["none", "uppercase", "lowercase", "capitalize"];
const isTransform = (value: unknown) => TRANSFORMS.includes(value as string);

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
        optionalFields(shadow, ["offsetX", "offsetY", "blur"], isFiniteNumber),
    )
  );
}

const RUN_FIELDS: Record<string, (value: unknown) => boolean> = {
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
};

const hasRunStyle = (value: Record<string, unknown>) =>
  Object.entries(RUN_FIELDS).every(([field, validate]) => optional(value[field], validate));

function isTextBlock(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.text) &&
    (LAYOUT_FIELDS.every((field) => value[field] === undefined) || isLayout(value)) &&
    hasRunStyle(value) &&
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
      (overrides) =>
        Array.isArray(overrides) &&
        overrides.every(
          (override: unknown) =>
            isRecord(override) &&
            Number.isSafeInteger(override.start) &&
            Number.isSafeInteger(override.end) &&
            isRecord(override.style) &&
            hasRunStyle(override.style),
        ),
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
    isShapeSpec(value.shape) &&
    isShapeFill(value.fill) &&
    optional(value.stroke, isStroke) &&
    optional(value.opacity, isFiniteNumber)
  );
}

/** A composition must reference every block exactly once and own all block geometry. */
function hasConsistentComposition(blocks: Record<string, unknown>[], elements: unknown[]): boolean {
  if (elements.length === 0) return false;
  const referenced = new Set<number>();
  for (const element of elements) {
    if (!isRecord(element) || element.kind !== "text") continue;
    const index = element.block as number;
    const block = blocks[index];
    if (!block || referenced.has(index)) return false;
    if (LAYOUT_FIELDS.some((field) => block[field] !== undefined)) return false;
    referenced.add(index);
  }
  return referenced.size === blocks.length;
}

export function isHostedTextPreset(value: unknown): value is Omit<HostedTextPreset, "origin"> {
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.label) ||
    !optional(value.thumbnailUrl, isString) ||
    !optional(value.group, (group) => typeof group === "boolean") ||
    !Array.isArray(value.blocks) ||
    value.blocks.length === 0 ||
    !value.blocks.every(isTextBlock)
  ) {
    return false;
  }
  if (value.composition === undefined) return true;
  const { composition } = value;
  return (
    isRecord(composition) &&
    Array.isArray(composition.elements) &&
    composition.elements.every(isCompositionElement) &&
    hasConsistentComposition(value.blocks as Record<string, unknown>[], composition.elements)
  );
}
