import {
  concatTransformationMatrix,
  type PDFDocument,
  type PDFFont,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  StandardFonts,
} from "pdf-lib";
import { color, type Layer } from "./format-model";
import { pdfColor } from "./pdf-geometry";

type TextLayer = Extract<Layer, { kind: "text" }>;

const fonts = {
  sans: [
    StandardFonts.Helvetica,
    StandardFonts.HelveticaOblique,
    StandardFonts.HelveticaBold,
    StandardFonts.HelveticaBoldOblique,
  ],
  serif: [
    StandardFonts.TimesRoman,
    StandardFonts.TimesRomanItalic,
    StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanBoldItalic,
  ],
  mono: [
    StandardFonts.Courier,
    StandardFonts.CourierOblique,
    StandardFonts.CourierBold,
    StandardFonts.CourierBoldOblique,
  ],
};

function getStandardFont(family: string, bold: boolean, italic: boolean) {
  const name = family.toLowerCase();
  const set = ["arial", "helvetica", "sans-serif"].includes(name)
    ? fonts.sans
    : ["times", "times new roman", "serif"].includes(name)
      ? fonts.serif
      : ["courier", "courier new", "monospace"].includes(name)
        ? fonts.mono
        : undefined;
  return set?.[Number(bold) * 2 + Number(italic)];
}

export interface PdfTextOptions {
  padding: number;
  wrap: boolean;
}

export async function preparePdfText(
  pdf: PDFDocument,
  layer: TextLayer,
  { padding, wrap }: PdfTextOptions,
  fontCache: Map<StandardFonts, PDFFont>,
): Promise<((page: PDFPage) => void) | undefined> {
  if (!layer.runs.some(({ text }) => /\S/.test(text))) return () => {};
  if (layer.runs.length !== 1) return;
  const { text, style } = layer.runs[0];
  const {
    fontFamily = "Arial",
    fontSize = 16,
    fontStyle = "normal",
    fontWeight = "normal",
    fill = "#000000",
  } = style;
  if (
    ![fontSize, padding].every(Number.isFinite) ||
    fontSize <= 0 ||
    padding < 0 ||
    !["normal", "italic"].includes(fontStyle) ||
    !["normal", "400", "bold", "700"].includes(fontWeight) ||
    /\t|\r/.test(text)
  )
    return;
  const ink = color(fill);
  const bold = ["bold", "700"].includes(fontWeight);
  const italic = fontStyle === "italic";
  const name = getStandardFont(fontFamily, bold, italic);
  const ctx = globalThis.document?.createElement("canvas").getContext("2d");
  if (!name || !ink || !ctx) return;
  ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${JSON.stringify(fontFamily)}`;
  ctx.textBaseline = "top";
  let font = fontCache.get(name);
  if (!font) {
    font = await pdf.embedFont(name);
    fontCache.set(name, font);
  }
  const chars = new Set(font.getCharacterSet());
  if ([...text].some((c) => c !== "\n" && !chars.has(c.codePointAt(0) ?? 0))) return;
  const lines = text.split("\n");
  const layout = lines.map((line) => ctx.measureText(line));
  const lineHeight = fontSize * (layer.lineHeight ?? 1.2);
  const available = layer.width - 2 * padding;
  if (
    !Number.isFinite(lineHeight) ||
    lineHeight <= 0 ||
    layout.some(
      ({ width, fontBoundingBoxAscent }) =>
        !Number.isFinite(width + fontBoundingBoxAscent) || (wrap && width > available + 0.5),
    )
  )
    return;
  const embeddedFont = font;
  return (page) => {
    for (const [index, line] of lines.entries()) {
      if (!line.trim()) continue;
      const { width, fontBoundingBoxAscent } = layout[index];
      const x =
        padding +
        (layer.align === "center"
          ? (available - width) / 2
          : layer.align === "right"
            ? available - width
            : 0);
      const y = -(padding + index * lineHeight + fontBoundingBoxAscent);
      const scaled = width / embeddedFont.widthOfTextAtSize(line, fontSize);
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(scaled, 0, 0, 1, x, y));
      page.drawText(line, { x: 0, y: 0, font: embeddedFont, size: fontSize, color: pdfColor(ink) });
      page.pushOperators(popGraphicsState());
    }
  };
}
