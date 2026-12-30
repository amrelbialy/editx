import type { TemplateFileFormats } from "../file-formats.types";
import { collectDesign, createDesignJson } from "./engine-format";
import { MAX_FILE_BYTES } from "./format-model";
import { readSvg, writeSvg } from "./svg-format";

function assertFileSize(file: File) {
  if (file.size > MAX_FILE_BYTES) throw new Error("Choose a file no larger than 20 MB.");
}

export const templateFileFormats: TemplateFileFormats = {
  async exportPdf(engine, scope) {
    const { exportPdf } = await import("./pdf-export");
    return exportPdf(engine, scope);
  },

  async importFile(file, signal) {
    assertFileSize(file);
    const name = file.name.replace(/\.(pptx|svg)$/i, "");
    let design: ReturnType<typeof readSvg>;
    if (/\.pptx$/i.test(file.name)) {
      const { readPptx } = await import("./pptx-import");
      const bytes = await file.arrayBuffer();
      signal.throwIfAborted();
      design = readPptx(new Uint8Array(bytes));
    } else if (/\.svg$/i.test(file.name)) {
      const xml = await file.text();
      signal.throwIfAborted();
      design = readSvg(xml);
    } else {
      throw new Error("Choose a PPTX or SVG file.");
    }
    const json = await createDesignJson(design, name);
    signal.throwIfAborted();
    return { document: { type: "json", json }, warnings: design.warnings };
  },

  async importSvgAsImage(file, signal) {
    assertFileSize(file);
    if (!/\.svg$/i.test(file.name)) throw new Error("Choose an SVG file.");
    const { rasterizeSvg } = await import("./svg-raster");
    const xml = await file.text();
    signal.throwIfAborted();
    const design = await rasterizeSvg(xml, signal);
    const json = await createDesignJson(design, file.name.replace(/\.svg$/i, ""));
    signal.throwIfAborted();
    return { document: { type: "json", json }, warnings: design.warnings };
  },

  async exportFile(engine, format) {
    const design = collectDesign(engine, format === "svg");
    const name = engine.document.getMetadata().name;
    const title = (typeof name === "string" && name.trim()) || "Untitled design";
    if (!design.pages.some((page) => page.layers.length || page.background)) {
      throw new Error("The selected pages contain nothing supported to export.");
    }
    const filename = `${title.replace(/[<>:"/\\|?*]/g, "-")}.${format}`;
    let file: Blob;
    if (format === "pptx") {
      const { writePptx } = await import("./pptx-export");
      file = await writePptx(design, title);
    } else {
      file = new Blob([await writeSvg(design.pages[0], design.warnings)], {
        type: "image/svg+xml",
      });
    }
    return { file, filename, warnings: design.warnings };
  },
};
