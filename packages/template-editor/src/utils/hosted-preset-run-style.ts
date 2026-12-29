import type { TextRunStyle, TextRunStyleUpdate } from "@editx/engine";
import type { HostedTextBlock, HostedTextRunStyle } from "../config/hosted-preset.types";
import type { TextBoxPadding } from "../properties/config.types";

/** Hosted presets are authored with a 24 px base size against a 1080 px reference edge. */
export const HOSTED_BASE_FONT_SIZE = 24;
export const HOSTED_REFERENCE_EDGE = 1080;

const SCALED_FIELDS = [
  "letterSpacing",
  "textStrokeWidth",
  "textShadowBlur",
  "textShadowOffsetX",
  "textShadowOffsetY",
  "backgroundCornerRadius",
] as const;

const COPIED_FIELDS = [
  "fontFamily",
  "fontWeight",
  "fontStyle",
  "textDecoration",
  "textStrokeColor",
  "textShadowColor",
  "backgroundColor",
  "backgroundOpacity",
] as const;

function scalePadding(padding: TextBoxPadding, scale: number) {
  const value =
    typeof padding === "number"
      ? { top: padding, right: padding, bottom: padding, left: padding }
      : padding;
  return {
    top: (value.top ?? 0) * scale,
    right: (value.right ?? 0) * scale,
    bottom: (value.bottom ?? 0) * scale,
    left: (value.left ?? 0) * scale,
  };
}

export function convertHostedRunStyle(
  source: HostedTextRunStyle,
  scale: number,
): TextRunStyleUpdate {
  const result: Record<string, unknown> = {};
  if (source.fontSizeScale !== undefined) {
    result.fontSize = Math.round(HOSTED_BASE_FONT_SIZE * source.fontSizeScale * scale);
  }
  for (const field of COPIED_FIELDS) {
    if (source[field] !== undefined) result[field] = source[field];
  }
  for (const field of SCALED_FIELDS) {
    const value = source[field];
    if (value !== undefined) result[field] = value * scale;
  }
  const transform = source.transform ?? source.textTransform;
  if (transform !== undefined) result.textTransform = transform;
  if (source.backgroundPadding !== undefined) {
    result.backgroundPadding = scalePadding(source.backgroundPadding, scale);
  }
  if (source.fill !== undefined) {
    result.fill = source.fill;
    if (source.fillGradient === undefined) result.fillGradient = null;
  }
  if (source.fillGradient !== undefined) result.fillGradient = source.fillGradient;
  return result as TextRunStyleUpdate;
}

export function toInitialRunStyle(style: TextRunStyleUpdate): Partial<TextRunStyle> {
  return Object.fromEntries(Object.entries(style).filter((entry) => entry[1] !== null));
}

function splitsSurrogatePair(text: string, index: number): boolean {
  if (index <= 0 || index >= text.length) return false;
  const previous = text.charCodeAt(index - 1);
  const next = text.charCodeAt(index);
  return previous >= 0xd800 && previous <= 0xdbff && next >= 0xdc00 && next <= 0xdfff;
}

/** Converts run overrides, dropping ranges that are out of bounds or split a surrogate pair. */
export function convertHostedRunOverrides(block: HostedTextBlock, scale: number) {
  const { text } = block;
  return (block.runOverrides ?? []).flatMap(({ start, end, style }) =>
    start >= 0 &&
    start < end &&
    end <= text.length &&
    !splitsSurrogatePair(text, start) &&
    !splitsSurrogatePair(text, end)
      ? [{ start, end, style: convertHostedRunStyle(style, scale) }]
      : [],
  );
}
