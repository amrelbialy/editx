import {
  colorToHex,
  EDITX_TEMPLATE_KIND,
  EditxEngine,
  FILL_SOLID_COLOR,
  hexToColor,
  IMAGE_SRC,
  loadImage,
  SHAPE_PATH_PRESERVE_ASPECT,
  TEXT_ALIGN,
  TEXT_LINE_HEIGHT,
  TEXT_PADDING,
  TEXT_RUNS,
} from "@editx/engine";
import { exportLayers, importGroups } from "./engine-format-groups";
import { collectGraphic, collectMaskFill } from "./engine-graphic-format";
import { collectSourceCrop, setSourceCrop } from "./engine-source-crop";
import {
  color,
  type FormatDesign,
  type FormatPage,
  type Frame,
  type Layer,
  rasterDataUrl,
} from "./format-model";
import { pictureCrop } from "./pptx-image-mask";
import { pptxBaselineOffset } from "./pptx-text-layout";

function rotationPosition(frame: Frame, direction: 1 | -1) {
  const { x, y, width, height, rotation } = frame;
  if (!rotation) return { x, y };
  const cos = Math.cos((rotation * Math.PI) / 180);
  const sin = Math.sin((rotation * Math.PI) / 180);
  // Interchange frames rotate around the center; most Editx layers rotate around the top-left.
  return {
    x: x + (direction * ((1 - cos) * width + sin * height)) / 2,
    y: y + (direction * ((1 - cos) * height - sin * width)) / 2,
  };
}

export async function createDesignJson(design: FormatDesign, name: string): Promise<string> {
  const engine = new EditxEngine();
  try {
    const [first] = design.pages;
    if (!first || !design.pages.some((page) => page.layers.length > 0)) {
      throw new Error("This file has no supported layers to import.");
    }
    await engine.scene.create({ width: first.width, height: first.height });
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name, description: "", tags: [], preview: null },
    });
    for (const [index, page] of design.pages.entries()) {
      const pageId = index === 0 ? engine.scene.getCurrentPage() : engine.scene.addPage(page);
      if (pageId == null) throw new Error("Could not create the imported page.");
      if (page.background) {
        engine.scene.setPageProperties(pageId, { backgroundColor: hexToColor(page.background) });
      }
      const groups = importGroups(engine.block);
      for (const layer of page.layers) {
        groups.moveTo(layer.groups ?? []);
        const { width, height } = layer;
        const { x, y } = layer.kind === "ellipse" ? layer : rotationPosition(layer, 1);
        const { block } = engine;
        let id: number;
        if (layer.kind === "text") {
          const baseline = layer.baseline === "font" ? pptxBaselineOffset(layer, 1) : undefined;
          if (layer.baseline === "font" && !baseline) {
            design.warnings.push(
              `Slide ${index + 1}: ${layer.name}: text baseline was not retained.`,
            );
          }
          id = block.addText(pageId, x + (baseline?.x ?? 0), y + (baseline?.y ?? 0), width, height);
          block.setProperty(id, TEXT_RUNS, layer.runs);
          block.setFloat(id, TEXT_PADDING, 0);
          if (layer.align) block.setTextAlign(id, layer.align);
          if (layer.lineHeight !== undefined) block.setTextLineHeight(id, layer.lineHeight);
        } else if (layer.kind === "image") {
          const { mask, src, sourceCrop } = layer;
          if (mask) {
            const image = await loadImage(src);
            const viewBox = mask.viewBox ?? { width, height };
            const crop = pictureCrop(viewBox, mask, image.naturalWidth, image.naturalHeight);
            id = block.addShape(pageId, "path", "image", x, y, width, height, {
              pathData: mask.pathData,
              viewBox,
            });
            if (crop) {
              const { scale, offsetX, offsetY } = crop;
              block.setFillImage(id, { src, mode: "crop", scale, offsetX, offsetY });
            } else {
              block.setFillImage(id, { src, mode: "cover" });
            }
            if (!crop || crop.approximate) {
              design.warnings.push(
                `Page ${index + 1}: ${layer.name}: mask retained, but the image crop was approximated${
                  crop ? " to preserve the photo's aspect ratio" : " using a centered cover fill"
                }.`,
              );
            }
          } else if (sourceCrop && Object.values(sourceCrop).some((inset) => inset !== 0)) {
            const { naturalWidth, naturalHeight } = await loadImage(src);
            id = block.addImage(pageId, src, x, y, width, height, naturalWidth, naturalHeight);
            setSourceCrop(block, id, sourceCrop, naturalWidth, naturalHeight);
          } else {
            id = block.addImage(pageId, src, x, y, width, height, width, height);
          }
        } else if (layer.kind === "path") {
          id = block.addShape(pageId, "path", "color", x, y, width, height, {
            pathData: layer.pathData,
            viewBox: layer.viewBox,
          });
          const shape = block.getShape(id);
          const fill = block.getFill(id);
          if (shape === null || fill === null) throw new Error(`Could not create ${layer.name}.`);
          block.setBool(shape, SHAPE_PATH_PRESERVE_ASPECT, false);
          block.setColor(fill, FILL_SOLID_COLOR, hexToColor(layer.fill));
        } else {
          id = block.addShape(
            pageId,
            layer.kind,
            layer.gradient ? "gradient" : "color",
            x,
            y,
            width,
            height,
          );
          const fill = block.getFill(id);
          if (fill === null) throw new Error(`Could not create the fill for ${layer.name}.`);
          if (layer.gradient) block.setFillGradient(id, layer.gradient);
          else if (layer.fill) block.setColor(fill, FILL_SOLID_COLOR, hexToColor(layer.fill));
          else block.setFillEnabled(id, false);
          if (layer.stroke) {
            block.setStrokeColor(id, hexToColor(layer.stroke.color));
            block.setStrokeWidth(id, layer.stroke.width);
            block.setStrokeEnabled(id, true);
          }
        }
        block.setName(id, layer.name);
        if (layer.rotation) block.setRotation(id, layer.rotation);
        groups.add(id);
      }
      groups.moveTo([]);
    }
    engine.scene.setActivePage(engine.scene.getPages()[0]);
    return engine.document.saveToString();
  } finally {
    engine.dispose();
  }
}

export function collectDesign(engine: EditxEngine, currentPageOnly: boolean): FormatDesign {
  const { block, scene } = engine;
  const pageIds = currentPageOnly ? [scene.getCurrentPage()] : scene.getPages();
  const warnings: string[] = [];
  if (currentPageOnly && engine.document.getProperties().kind === EDITX_TEMPLATE_KIND) {
    if (engine.template.listVariables().length)
      warnings.push("SVG does not retain template variables or bindings.");
    if (engine.template.listImagePlaceholders().length)
      warnings.push("SVG does not retain image placeholder behavior.");
  }
  const pages = pageIds.map((pageId, index): FormatPage => {
    if (pageId == null) throw new Error("No active page to export.");
    const { width, height, backgroundColor } = scene.getPageProperties(pageId);
    const warn = (message: string) => warnings.push(`Page ${index + 1}: ${message}`);
    let background: string | undefined;
    if (backgroundColor.a > 0) {
      background = colorToHex({ ...backgroundColor, a: 1 });
      if (backgroundColor.a < 1) warn("Page background transparency was not retained.");
    }
    const layers: Layer[] = [];
    for (const { id, groups } of exportLayers(block, pageId, currentPageOnly, warn)) {
      const type = block.getType(id);
      const name = block.getName(id) || type || "Unnamed layer";
      const engineFrame = {
        ...block.getPosition(id),
        ...block.getSize(id),
        rotation: block.getRotation(id),
        name,
        ...(groups.length ? { groups } : {}),
      };
      const frame =
        type === "graphic" && block.getKind(block.getShape(id) ?? id) === "ellipse"
          ? engineFrame
          : { ...engineFrame, ...rotationPosition(engineFrame, -1) };
      if (type === "text") {
        const runs = block.getTextRuns(id);
        const align = block.getString(id, TEXT_ALIGN);
        if (
          runs.some(
            ({ style }) =>
              Object.entries(style).some(
                ([key, value]) =>
                  value !== undefined &&
                  !(key === "letterSpacing" && value === 0) &&
                  !["fontSize", "fontFamily", "fontWeight", "fontStyle", "fill"].includes(key),
              ) ||
              (style.fill && !color(style.fill)),
          )
        ) {
          warn(`${name}: some text styling was not retained.`);
        }
        layers.push({
          ...frame,
          kind: "text",
          runs,
          align: align === "center" || align === "right" ? align : "left",
          baseline: "canvas",
          lineHeight: block.getFloat(id, TEXT_LINE_HEIGHT),
        });
      } else if (type === "image") {
        const src = block.getString(id, IMAGE_SRC);
        if (!rasterDataUrl(src)) {
          warn(`${name}: only embedded PNG and JPEG images can be exported; skipped.`);
          continue;
        }
        const cropped = block.hasCrop(id);
        const sourceCrop = cropped ? collectSourceCrop(block, id) : undefined;
        if (cropped && !sourceCrop) warn(`${name}: unsupported image crop was not retained.`);
        layers.push({ ...frame, kind: "image", src, sourceCrop });
      } else if (type === "graphic") {
        if (block.getKind(id) === "path" && block.isFillEnabled(id)) {
          const src = block.getFillImage(id)?.src;
          if (rasterDataUrl(src)) {
            const maskFill = collectMaskFill(block, id, frame);
            if (!maskFill) warn(`${name}: image mask and crop were not retained in export.`);
            if (block.isStrokeEnabled(id)) warn(`${name}: image mask outline was not retained.`);
            if (block.getOpacity(id) !== 1) warn(`${name}: layer opacity was not retained.`);
            layers.push({ ...frame, kind: "image", src, maskFill });
            continue;
          }
        }
        const graphic = collectGraphic(block, id, frame, warn, currentPageOnly);
        if (!graphic) continue;
        layers.push(graphic);
      } else {
        warn(`${name}: unsupported layer; skipped.`);
        continue;
      }
      if (block.getOpacity(id) !== 1) warn(`${name}: layer opacity was not retained.`);
    }
    return { width, height, background, layers };
  });
  if (!pages.length) throw new Error("No pages to export.");
  return { pages, warnings };
}
