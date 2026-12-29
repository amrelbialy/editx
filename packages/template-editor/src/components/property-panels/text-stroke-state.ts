import type { EditxEngine, TextRunStyle } from "@editx/engine";
import { getColorOpacity, toOpaqueHexColor } from "@editx/ui";

export type StrokeMode = "color" | "gradient";

export interface StrokeState {
  mode: StrokeMode;
  color: string;
  opacity: number;
  width: number;
  gradientAngle: number;
  gradientStart: string;
  gradientEnd: string;
  gradientOpacity: number;
}

export type GradientDraft = Pick<
  StrokeState,
  "gradientAngle" | "gradientStart" | "gradientEnd" | "gradientOpacity"
>;

export function restoreGradientDraft(state: StrokeState, draft: GradientDraft | null): StrokeState {
  return state.mode === "color" && draft ? { ...state, ...draft } : state;
}

export function readStroke(
  engine: EditxEngine,
  blockId: number,
  selectionStart?: number,
): StrokeState {
  const runs = engine.block.getTextRuns(blockId);
  let style: TextRunStyle = runs[0]?.style ?? {};
  if (selectionStart != null && selectionStart > 0) {
    let offset = 0;
    for (const run of runs) {
      if (offset + run.text.length > selectionStart) {
        style = run.style;
        break;
      }
      offset += run.text.length;
    }
  }
  const color = style.textStrokeColor ?? "#ffffff";
  const gradient = style.textStrokeGradient;
  const first = gradient?.stops[0]?.color ?? color;
  const last = gradient?.stops[gradient.stops.length - 1]?.color ?? "#000000";
  return {
    mode: gradient ? "gradient" : "color",
    color,
    opacity: getColorOpacity(color),
    width: style.textStrokeWidth ?? 0,
    gradientAngle: gradient?.angle ?? 0,
    gradientStart: toOpaqueHexColor(first),
    gradientEnd: toOpaqueHexColor(last),
    gradientOpacity: getColorOpacity(first),
  };
}
