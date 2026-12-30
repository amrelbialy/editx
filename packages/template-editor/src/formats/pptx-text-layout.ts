import { child, type Layer, num } from "./format-model";

type TextLayer = Extract<Layer, { kind: "text" }>;

export function readPptxLineHeight(
  body: Element | undefined,
  runs: TextLayer["runs"],
  warn: () => void,
): number | undefined {
  const spacings = Array.from(body?.children ?? [])
    .filter((node) => node.localName === "p")
    .map((node) => child(child(node, "pPr"), "lnSpc"));
  if (!spacings.some(Boolean)) return;
  const size = uniformFontSize(runs);
  const points = num(child(spacings[0], "spcPts"), "val") / 100;
  if (
    size &&
    points > 0 &&
    Number.isFinite(points) &&
    spacings.every((spacing) => num(child(spacing, "spcPts"), "val") / 100 === points)
  ) {
    const ratio = points / (size * 0.75);
    if (Number.isFinite(ratio) && ratio > 0) return ratio;
  }
  warn();
}

export function uniformFontSize(runs: TextLayer["runs"]): number | undefined {
  const sizes = new Set(
    runs.filter(({ text }) => /[^\r\n]/.test(text)).map(({ style }) => style.fontSize ?? 16),
  );
  const [size] = sizes;
  if (sizes.size === 1 && Number.isFinite(size) && size > 0) return size;
}

export function pptxBaselineOffset(layer: TextLayer, direction: 1 | -1) {
  const run = layer.runs.find(({ text }) => /\S/.test(text));
  if (!run) return { x: 0, y: 0 };
  const {
    fontSize = 16,
    fontFamily = "Arial",
    fontStyle = "normal",
    fontWeight = "normal",
  } = run.style;
  const ctx = globalThis.document?.createElement("canvas").getContext("2d");
  if (!ctx || !(fontSize > 0 && Number.isFinite(fontSize))) return;
  ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${JSON.stringify(fontFamily)}`;
  // Canvas's top baseline is the em top, not the top of the font's ascender box.
  ctx.textBaseline = "top";
  const ascent = ctx.measureText(run.text.trim().slice(0, 32)).fontBoundingBoxAscent;
  if (!Number.isFinite(ascent)) return;
  const offset = direction * ascent;
  const angle = ((layer.rotation ?? 0) * Math.PI) / 180;
  return { x: -Math.sin(angle) * offset, y: Math.cos(angle) * offset };
}
