import { EDITX_TEMPLATE_KIND, type EditxEngine, type ExportOptions } from "@editx/engine";
import { zipSync } from "fflate";
import { downloadFile, safeFilename, toArrayBuffer } from "./download-file";

export type TemplatePageExportTarget =
  | { readonly mode: "current" }
  | { readonly mode: "selected"; readonly ids: readonly number[] }
  | { readonly mode: "all" };

function assertReady(engine: EditxEngine): void {
  if (engine.document.getProperties().kind !== EDITX_TEMPLATE_KIND) return;
  const report = engine.template.getPreflightReport();
  if (!report.ready) {
    throw new Error(
      `Complete required template content before exporting images: ${report.errors.map(({ message }) => message).join("; ")}`,
    );
  }
}

export async function exportTemplatePages(
  engine: EditxEngine,
  target: TemplatePageExportTarget,
  options: ExportOptions,
): Promise<void> {
  assertReady(engine);
  let changed = false;
  const unsubscribe = engine.document.onChanged(() => {
    changed = true;
  });
  const assertCurrent = () => {
    if (changed) throw new Error("The document changed during export. Please try again.");
  };
  try {
    if (target.mode === "current") {
      const pageId = engine.scene.getCurrentPage();
      if (pageId == null) throw new Error("There is no current page to export.");
      const image = await engine.exportPage(pageId, options);
      assertCurrent();
      const extension = options.format === "jpeg" ? "jpg" : (options.format ?? "png");
      downloadFile(image, `${safeFilename(engine.document.getMetadata().name)}.${extension}`);
      return;
    }

    const pages = engine.scene.getPages();
    const requested = target.mode === "selected" ? new Set(target.ids) : new Set(pages);
    if (requested.size === 0) throw new Error("Select at least one page to export.");
    for (const id of requested) {
      if (!pages.includes(id)) throw new Error("A selected page no longer exists.");
    }
    const extension = options.format === "jpeg" ? "jpg" : (options.format ?? "png");
    const files: Record<string, Uint8Array> = {};
    for (const [index, pageId] of pages.entries()) {
      if (!requested.has(pageId)) continue;
      assertCurrent();
      const image = await engine.exportPage(pageId, options);
      assertCurrent();
      const pageName = safeFilename(engine.scene.getPageProperties(pageId).name);
      const prefix = String(index + 1).padStart(Math.max(2, String(pages.length).length), "0");
      files[`${prefix}-${pageName}.${extension}`] = new Uint8Array(await image.arrayBuffer());
      assertCurrent();
    }
    const archive = new Uint8Array(zipSync(files, { level: 0 }));
    assertCurrent();
    downloadFile(
      new Blob([toArrayBuffer(archive)], { type: "application/zip" }),
      `${safeFilename(engine.document.getMetadata().name)}.zip`,
    );
  } finally {
    unsubscribe();
  }
}
