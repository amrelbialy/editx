import {
  TEXT_ALIGN,
  TEXT_LINE_HEIGHT,
  TEXT_PADDING,
  TEXT_VERTICAL_ALIGN,
} from "../block/property-keys";
import type { EditxEngine } from "../editx-engine";

export const textEditingInputStyles = `
[data-editx-text-input], [data-editx-text-input] * {
  color: transparent !important;
  -webkit-text-fill-color: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  text-shadow: none !important;
  -webkit-text-stroke-width: 0 !important;
}
[data-editx-text-input] p { margin: 0; }
[data-editx-text-input]::selection, [data-editx-text-input] *::selection {
  background: transparent !important;
}
@keyframes ex-caret-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
`;

export function positionTextEditingOverlay(
  engine: EditxEngine,
  blockId: number,
  overlay: HTMLElement,
) {
  const matrix = engine.editor._getBlockScreenTransform(blockId);
  if (!matrix) return null;
  const { a, b, c, d, e, f } = matrix;
  const scale = Math.hypot(a, b);
  if (!scale) return null;

  const size = engine.block.getSize(blockId);
  const style = engine.block.getTextRuns(blockId)[0]?.style;
  const alignment = engine.block.getString(blockId, TEXT_VERTICAL_ALIGN);
  Object.assign(overlay.style, {
    transform: `matrix(${a}, ${b}, ${c}, ${d}, ${e}, ${f})`,
    width: `${size.width}px`,
    height: `${size.height}px`,
    justifyContent:
      alignment === "middle" ? "center" : alignment === "bottom" ? "flex-end" : "flex-start",
    textAlign: engine.block.getString(blockId, TEXT_ALIGN) || "left",
    lineHeight: String(engine.block.getFloat(blockId, TEXT_LINE_HEIGHT) ?? 1.2),
    padding: `${engine.block.getFloat(blockId, TEXT_PADDING) ?? 0}px`,
    fontFamily: style?.fontFamily ?? "Arial",
    fontSize: `${style?.fontSize ?? 16}px`,
    letterSpacing: `${style?.letterSpacing ?? 0}px`,
    textTransform: style?.textTransform ?? "none",
    outline: `${3 / scale}px solid var(--primary, #2563eb)`,
  });
  return scale;
}

export function drawTextEditingSelection(
  engine: EditxEngine,
  blockId: number,
  layer: HTMLElement,
  selection: { from: number; to: number } | null,
  scale: number,
) {
  if (!selection) {
    layer.replaceChildren();
    return;
  }
  const collapsed = selection.from === selection.to;
  const caret = collapsed ? engine.block.getTextCaretRect(blockId, selection.to) : null;
  const rects = collapsed
    ? caret
      ? [{ ...caret, width: 2 / scale }]
      : []
    : engine.block.getTextSelectionRects(blockId, selection.from, selection.to);
  layer.replaceChildren(
    ...rects.map(({ x, y, width, height }) => {
      const rect = layer.ownerDocument.createElement("div");
      Object.assign(rect.style, {
        position: "absolute",
        left: `${x}px`,
        top: `${y}px`,
        width: `${width}px`,
        height: `${height}px`,
        background: collapsed
          ? "var(--primary, #2563eb)"
          : "color-mix(in srgb, var(--primary, #2563eb) 30%, transparent)",
        animation: collapsed ? "ex-caret-blink 1.06s steps(1) infinite" : "",
      });
      return rect;
    }),
  );
}
