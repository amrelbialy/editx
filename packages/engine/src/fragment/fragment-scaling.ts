import type { BlockData, PropertyValue, TextRun } from "../block/block.types";
import * as P from "../block/property-keys";
import type { FragmentTargetFrame } from "./fragment-types";

const STYLE_LENGTHS = new Set<string>([
  P.FONT_SIZE,
  P.STROKE_WIDTH,
  P.TEXT_PADDING,
  P.TEXT_CURVE_RADIUS,
  P.TEXT_BACKGROUND_CORNER_RADIUS,
  P.TEXT_BACKGROUND_PADDING_TOP,
  P.TEXT_BACKGROUND_PADDING_RIGHT,
  P.TEXT_BACKGROUND_PADDING_BOTTOM,
  P.TEXT_BACKGROUND_PADDING_LEFT,
  P.SHADOW_OFFSET_X,
  P.SHADOW_OFFSET_Y,
  P.SHADOW_BLUR,
  P.SHAPE_RECT_CORNER_RADIUS,
  P.SHAPE_LINE_POINTER_LENGTH,
  P.SHAPE_LINE_POINTER_WIDTH,
]);

const RUN_LENGTHS = [
  "fontSize",
  "letterSpacing",
  "backgroundCornerRadius",
  "textShadowBlur",
  "textShadowOffsetX",
  "textShadowOffsetY",
  "textStrokeWidth",
] as const;

export function scaleFragmentBlock(
  block: BlockData,
  root: boolean,
  scaleX: number,
  scaleY: number,
  styleScale: number,
  target: FragmentTargetFrame,
): BlockData {
  const properties = structuredClone(block.properties);
  scaleNumber(properties, P.POSITION_X, scaleX, root ? target.x : 0);
  scaleNumber(properties, P.POSITION_Y, scaleY, root ? target.y : 0);
  scaleNumber(properties, P.SIZE_WIDTH, scaleX);
  scaleNumber(properties, P.SIZE_HEIGHT, scaleY);
  for (const key of STYLE_LENGTHS) scaleNumber(properties, key, styleScale);
  const runs = properties[P.TEXT_RUNS];
  if (Array.isArray(runs)) properties[P.TEXT_RUNS] = scaleRuns(runs as TextRun[], styleScale);
  return { ...structuredClone(block), properties };
}

function scaleNumber(
  properties: Record<string, PropertyValue>,
  key: string,
  scale: number,
  offset = 0,
): void {
  const value = properties[key];
  if (typeof value === "number") properties[key] = value * scale + offset;
}

function scaleRuns(runs: TextRun[], scale: number): TextRun[] {
  return runs.map((run) => {
    const style = { ...run.style };
    for (const key of RUN_LENGTHS) {
      const value = style[key];
      if (typeof value === "number") style[key] = value * scale;
    }
    if (style.backgroundPadding) {
      style.backgroundPadding = Object.fromEntries(
        Object.entries(style.backgroundPadding).map(([key, value]) => [key, value * scale]),
      );
    }
    return { ...run, style };
  });
}
