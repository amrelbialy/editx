import PptxGenJS from "pptxgenjs";
import { color, escapeXml, type FormatDesign } from "./format-model";
import { freeformPoints } from "./pptx-freeform";
import { createNativeMask, type NativeMask, writeNativeMasks } from "./pptx-mask-export";
import { pptxBaselineOffset, uniformFontSize } from "./pptx-text-layout";

// PptxGenJS implements custom geometry at runtime but omits it from SHAPE_NAME.
const FREEFORM = "custGeom" as PptxGenJS.SHAPE_NAME;

export async function writePptx(design: FormatDesign, title: string): Promise<Blob> {
  const pptx = new PptxGenJS();
  const [first] = design.pages;
  if (!first) throw new Error("No pages to export.");
  const { width, height } = first;
  if (design.pages.some((page) => page.width !== width || page.height !== height)) {
    throw new Error("PPTX requires all pages to have the same dimensions.");
  }
  pptx.title = title;
  pptx.defineLayout({ name: "Editx", width: width / 96, height: height / 96 });
  pptx.layout = "Editx";
  const masks = new Map<number, Map<number, NativeMask>>();
  for (const [index, page] of design.pages.entries()) {
    const slide = pptx.addSlide();
    const slideMasks = new Map<number, NativeMask>();
    let pictureIndex = 0;
    if (page.background) slide.background = { color: page.background.slice(1) };
    for (const layer of page.layers) {
      const options = {
        x: layer.x / 96,
        y: layer.y / 96,
        w: layer.width / 96,
        h: layer.height / 96,
        rotate: ((layer.rotation ?? 0) + 360) % 360,
        objectName: layer.name,
      };
      if (layer.kind === "image") {
        if (layer.maskFill) {
          const mask = await createNativeMask(layer.maskFill, layer.src);
          if (mask) slideMasks.set(pictureIndex, mask);
          else
            design.warnings.push(
              `${layer.name}: image mask and crop were not retained in PPTX export.`,
            );
        }
        pictureIndex++;
        const crop = layer.sourceCrop;
        if (crop) {
          const w = options.w / (1 - crop.left - crop.right);
          const h = options.h / (1 - crop.top - crop.bottom);
          slide.addImage({
            ...options,
            data: layer.src,
            w,
            h,
            sizing: { type: "crop", x: w * crop.left, y: h * crop.top, w: options.w, h: options.h },
          });
        } else {
          slide.addImage({ ...options, data: layer.src });
        }
      } else if (layer.kind === "text") {
        const baseline = layer.baseline === "canvas" ? pptxBaselineOffset(layer, -1) : undefined;
        if (layer.baseline === "canvas" && !baseline) {
          design.warnings.push(`${layer.name}: text baseline was not retained in PPTX export.`);
        }
        const size = uniformFontSize(layer.runs);
        if (!size && layer.lineHeight !== undefined && layer.lineHeight !== 1.2) {
          design.warnings.push(
            `${layer.name}: mixed-size line spacing was not retained in PPTX export.`,
          );
        }
        slide.addText(
          layer.runs.map(({ text, style }) => ({
            text,
            options: {
              fontFace: style.fontFamily ? escapeXml(style.fontFamily) : undefined,
              fontSize: (style.fontSize ?? 16) * 0.75,
              color: color(style.fill)?.slice(1) ?? "000000",
              bold: style.fontWeight === "bold" || Number(style.fontWeight) >= 600,
              italic: style.fontStyle === "italic",
            },
          })),
          {
            ...options,
            x: options.x + (baseline?.x ?? 0) / 96,
            y: options.y + (baseline?.y ?? 0) / 96,
            align: layer.align,
            margin: 0,
            valign: "top",
            lineSpacing:
              size && layer.lineHeight !== undefined ? size * 0.75 * layer.lineHeight : undefined,
          },
        );
      } else if (layer.kind === "path") {
        const points = freeformPoints(layer);
        if (points) {
          slide.addShape(FREEFORM, {
            ...options,
            points,
            fill: { color: layer.fill.slice(1) },
            line: { transparency: 100 },
          });
        } else {
          design.warnings.push(`${layer.name}: unsupported vector path; skipped.`);
        }
      } else {
        slide.addShape(layer.kind === "rect" ? pptx.ShapeType.rect : pptx.ShapeType.ellipse, {
          ...options,
          fill: layer.fill ? { color: layer.fill.slice(1) } : undefined,
          line: layer.stroke
            ? { color: layer.stroke.color.slice(1), width: layer.stroke.width * 0.75 }
            : { transparency: 100 },
        });
      }
    }
    if (slideMasks.size) masks.set(index + 1, slideMasks);
  }
  const output = await pptx.write({ outputType: "blob", compression: true });
  if (!(output instanceof Blob)) throw new Error("PPTX export did not produce a file.");
  return writeNativeMasks(output, masks);
}
