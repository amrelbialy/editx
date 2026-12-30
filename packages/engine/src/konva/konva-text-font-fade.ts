import type Konva from "konva";
import type { TextRun } from "../block/block.types";

const delayMs = 200;
const fadeMs = 140;
const dimmed = 0.75;

interface Fade {
  loading: boolean;
  opacity: number;
  cancel?: () => void;
}

const fades = new WeakMap<Konva.Shape, Fade>();
const authoredFonts = new WeakMap<Konva.Shape, { text: string; signature: string }>();

export function getTextFontFade(node: Konva.Shape, context: Konva.Context): number {
  const fade = fades.get(node);
  // Offscreen canvases (including exports and caches) always use authored opacity.
  return fade && context.getCanvas() === node.getLayer()?.getCanvas() ? fade.opacity : 1;
}

export function syncTextFontFade(
  node: Konva.Shape,
  runs: readonly TextRun[],
  loading: boolean,
): void {
  const previous = authoredFonts.get(node);
  const authored = describeAuthoredFonts(runs);
  authoredFonts.set(node, authored);
  const switched = previous?.text === authored.text && previous.signature !== authored.signature;
  const current = fades.get(node);
  if (!current && !loading && !switched) return;
  if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    current?.cancel?.();
    fades.delete(node);
    return;
  }
  if (current?.loading === loading && !switched) return;
  const fade = current ?? { loading: false, opacity: 1 };
  fade.cancel?.();
  fade.loading = loading;
  fades.set(node, fade);
  if (switched) {
    fade.opacity = dimmed;
    if (!loading) animate(node, fade, 1);
  } else if (loading && fade.opacity === 1) {
    const timer = setTimeout(() => animate(node, fade, dimmed), delayMs);
    fade.cancel = () => clearTimeout(timer);
  } else if (fade.opacity !== 1 || loading) {
    animate(node, fade, loading ? dimmed : 1);
  } else {
    fades.delete(node);
  }
}

function describeAuthoredFonts(runs: readonly TextRun[]) {
  let text = "";
  const spans: [number, string][] = [];
  for (const { text: content, style } of runs) {
    const face = style.fontFace;
    const font = face
      ? JSON.stringify([face.sourceId, face.typefaceId, face.faceId])
      : (style.fontFamily ?? "Arial");
    const last = spans[spans.length - 1];
    if (last?.[1] !== font) spans.push([text.length, font]);
    text += content;
  }
  return { text, signature: JSON.stringify(spans) };
}

function animate(node: Konva.Shape, fade: Fade, target: number): void {
  const start = performance.now();
  const from = fade.opacity;
  let frame = requestAnimationFrame(tick);
  fade.cancel = () => cancelAnimationFrame(frame);

  function tick(now: number) {
    const layer = node.getLayer();
    if (!layer?.getStage()) {
      fades.delete(node);
      return;
    }
    const progress = Math.min(1, (now - start) / fadeMs);
    fade.opacity = from + (target - from) * progress;
    layer.batchDraw();
    if (progress < 1) frame = requestAnimationFrame(tick);
    else if (!fade.loading) fades.delete(node);
    else fade.cancel = undefined;
  }
}
