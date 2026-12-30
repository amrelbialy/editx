import {
  EDITX_TEMPLATE_KIND,
  type EditxEngine,
  TEXT_AUTO_WIDTH,
  TEXT_PADDING,
  TEXT_VERTICAL_ALIGN,
  TEXT_WRAP,
} from "@editx/engine";
import {
  clip,
  endPath,
  fill,
  PDFDocument,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  type StandardFonts,
  setFillingColor,
} from "pdf-lib";
import type { TemplatePdfPageScope } from "../file-formats.types";
import { safeFilename, toArrayBuffer } from "../utils/download-file";
import { collectDesign } from "./engine-format";
import { sourceImageFrame } from "./engine-source-crop";
import type { Layer } from "./format-model";
import { maskImageFrame } from "./mask-image-frame";
import { POINTS_PER_PIXEL, pdfColor, pdfFrame, pdfPath } from "./pdf-geometry";
import { preparePdfText } from "./pdf-text";
import { readPathCommands } from "./vector-path";

type Paint = (page: PDFPage) => void;

async function prepareImage(
  pdf: PDFDocument,
  layer: Extract<Layer, { kind: "image" }>,
  cache: Map<string, PDFImage>,
): Promise<Paint | undefined> {
  const { src, width, height, maskFill, sourceCrop } = layer;
  const mask = maskFill && readPathCommands(maskFill.pathData);
  if (maskFill && !mask) return;
  let image = cache.get(src);
  if (!image) {
    image = src.toLowerCase().startsWith("data:image/png;")
      ? await pdf.embedPng(src)
      : await pdf.embedJpg(src);
    cache.set(src, image);
  }
  const embeddedImage = image;
  const sx = maskFill ? width / maskFill.width : 1;
  const sy = maskFill ? height / maskFill.height : 1;
  const bitmap = maskFill
    ? await maskImageFrame(maskFill, src)
    : sourceCrop
      ? sourceImageFrame(width, height, sourceCrop)
      : { x: 0, y: 0, width, height };
  return (page) => {
    if (mask) page.pushOperators(...pdfPath(mask, sx, sy), clip(), endPath());
    else if (sourceCrop)
      page.pushOperators(rectangle(0, -height, width, height), clip(), endPath());
    page.drawImage(embeddedImage, {
      x: bitmap.x * sx,
      y: -(bitmap.y + bitmap.height) * sy,
      width: bitmap.width * sx,
      height: bitmap.height * sy,
    });
  };
}

function prepareShape(layer: Exclude<Layer, { kind: "text" | "image" }>): Paint | undefined {
  const { width, height } = layer;
  if (layer.kind === "path") {
    const commands = readPathCommands(layer.pathData);
    if (!commands) return;
    const path = pdfPath(commands, width / layer.viewBox.width, height / layer.viewBox.height);
    return (page) => page.pushOperators(setFillingColor(pdfColor(layer.fill)), ...path, fill());
  }
  const options = {
    color: layer.fill ? pdfColor(layer.fill) : undefined,
    borderColor: layer.stroke ? pdfColor(layer.stroke.color) : undefined,
    borderWidth: layer.stroke?.width ?? 0,
  };
  return layer.kind === "rect"
    ? (page) => page.drawRectangle({ ...options, x: 0, y: -height, width, height })
    : (page) =>
        page.drawEllipse({
          ...options,
          x: width / 2,
          y: -height / 2,
          xScale: width / 2,
          yScale: height / 2,
        });
}

function needsRaster(block: EditxEngine["block"], id: number): boolean {
  if (block.isShadowEnabled(id) || block.getEffects(id).length > 0) return true;
  const type = block.getType(id);
  if (type === "text")
    return (
      block.getTextBackground(id).enabled ||
      block.isFillEnabled(id) ||
      block.getTextCurve(id) !== null ||
      block.getString(id, TEXT_VERTICAL_ALIGN) !== "top"
    );
  return (
    type === "image" &&
    (block.getCropRotation(id) !== 0 ||
      block.isCropFlippedHorizontal(id) ||
      block.isCropFlippedVertical(id))
  );
}

export async function exportPdf(engine: EditxEngine, scope: TemplatePdfPageScope) {
  const current = engine.scene.getCurrentPage();
  if (scope === "current" && current === null)
    throw new Error("There is no current page to export.");
  const ids = scope === "current" && current !== null ? [current] : engine.scene.getPages();
  if (!ids.length) throw new Error("There are no pages to export.");
  if (engine.document.getProperties().kind === EDITX_TEMPLATE_KIND) {
    const preflight = engine.template.getPreflightReport();
    if (!preflight.ready)
      throw new Error(
        `Complete required template content before exporting PDF: ${preflight.errors.map(({ message }) => message).join("; ")}`,
      );
  }
  let changed = false;
  const unsubscribe = engine.document.onChanged(() => {
    changed = true;
  });
  const assertCurrent = () => {
    if (changed) throw new Error("The document changed during PDF export. Please try again.");
  };
  try {
    const title = safeFilename(engine.document.getMetadata().name);
    const { pages, warnings: conversionWarnings } = collectDesign(engine, scope === "current");
    const warnings: string[] = [];
    const pdf = await PDFDocument.create();
    pdf.setTitle(title);
    const fonts = new Map<StandardFonts, PDFFont>();
    const images = new Map<string, PDFImage>();
    for (const [index, id] of ids.entries()) {
      assertCurrent();
      const { width, height, layers, background } = pages[index];
      const visible = engine.block.getChildren(id).filter((child) => engine.block.isVisible(child));
      const label = `Page ${index + 1}:`;
      const painters: Paint[] = [];
      const reason = conversionWarnings.find((warning) => warning.startsWith(`${label} `));
      let fallback = reason?.slice(label.length + 1);
      if (!fallback && visible.length !== layers.length) fallback = "unsupported layer";
      if (!fallback)
        for (const [i, layer] of layers.entries()) {
          const block = engine.block;
          const child = visible[i];
          const paint = needsRaster(block, child)
            ? undefined
            : layer.kind === "text"
              ? await preparePdfText(
                  pdf,
                  layer,
                  {
                    padding: block.getFloat(child, TEXT_PADDING),
                    wrap:
                      !block.getBool(child, TEXT_AUTO_WIDTH) &&
                      block.getString(child, TEXT_WRAP) !== "none",
                  },
                  fonts,
                )
              : layer.kind === "image"
                ? await prepareImage(pdf, layer, images)
                : prepareShape(layer);
          if (!paint) {
            fallback = `${layer.name}: unsupported vector export styling`;
            break;
          }
          painters.push((page) => {
            page.pushOperators(pushGraphicsState());
            pdfFrame(page, layer);
            paint(page);
            page.pushOperators(popGraphicsState());
          });
        }
      const pageWidth = width * POINTS_PER_PIXEL;
      const pageHeight = height * POINTS_PER_PIXEL;
      const page = pdf.addPage([pageWidth, pageHeight]);
      if (fallback) {
        const image = await engine.exportPage(id, { format: "png" });
        const png = await pdf.embedPng(await image.arrayBuffer());
        page.drawImage(png, { x: 0, y: 0, width: pageWidth, height: pageHeight });
        warnings.push(
          `${label} rendered as an image to preserve appearance (${fallback}). Text on this page is not selectable.`,
        );
      } else {
        if (background)
          page.drawRectangle({
            x: 0,
            y: 0,
            width: pageWidth,
            height: pageHeight,
            color: pdfColor(background),
          });
        for (const paint of painters) paint(page);
      }
    }
    const bytes = await pdf.save();
    assertCurrent();
    return {
      file: new Blob([toArrayBuffer(bytes)], { type: "application/pdf" }),
      filename: `${title}.pdf`,
      warnings,
    };
  } finally {
    unsubscribe();
  }
}
