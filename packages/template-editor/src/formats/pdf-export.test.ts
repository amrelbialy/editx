import { EditxEngine, TEXT_RUNS } from "@editx/engine";
import { decodePDFRawStream, PDFArray, PDFDocument, type PDFPage, PDFRawStream } from "pdf-lib";
import { expect, it, vi } from "vitest";
import { exportPdf } from "./pdf-export";

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4Q8AAAAASUVORK5CYII=";

function content(page: PDFPage): string {
  const contents = page.node.Contents();
  if (!contents) throw new Error("Expected PDF page content.");
  return (contents instanceof PDFArray ? contents.asArray() : [contents])
    .map((ref) => {
      const stream = page.doc.context.lookup(ref, PDFRawStream);
      return new TextDecoder().decode(decodePDFRawStream(stream).decode());
    })
    .join("\n");
}

it("retains native text and vectors while rasterizing only unsupported pages", async () => {
  const engine = new EditxEngine();
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    measureText: () => ({ width: 40, fontBoundingBoxAscent: 14 }) as TextMetrics,
  } as CanvasRenderingContext2D);
  try {
    await engine.scene.create({ width: 640, height: 360 });
    const first = engine.scene.getPages()[0];
    const text = engine.block.addText(first, 20, 30, 100, 40);
    engine.block.setProperty(text, TEXT_RUNS, [
      { text: "Hello", style: { fontFamily: "Arial", fontSize: 16, letterSpacing: 0 } },
    ]);
    engine.block.addShape(first, "path", "color", 20, 80, 60, 40, {
      pathData: "M0 0 C5 10 25 15 60 10 L40 40 Z",
      viewBox: { width: 60, height: 40 },
    });
    const second = engine.scene.addPage({ width: 320, height: 800 });
    const custom = engine.block.addText(second, 20, 30, 200, 40);
    engine.block.setProperty(custom, TEXT_RUNS, [
      { text: "Unsupported font", style: { fontFamily: "Fira Code" } },
    ]);
    engine.scene.setActivePage(second);
    const raster = vi
      .spyOn(engine, "exportPage")
      .mockResolvedValue(
        new Blob([Uint8Array.from(atob(PNG), (char) => char.charCodeAt(0))], { type: "image/png" }),
      );

    const result = await exportPdf(engine, "all");
    const pages = (await PDFDocument.load(await result.file.arrayBuffer())).getPages();
    expect(result.file.type).toBe("application/pdf");
    expect(result.filename).toMatch(/\.pdf$/);
    expect(pages.map((page) => page.getSize())).toEqual([
      { width: 480, height: 270 },
      { width: 240, height: 600 },
    ]);
    expect(content(pages[0])).toMatch(/<48656C6C6F> Tj/i);
    expect(content(pages[0])).toContain("5 -10 25 -15 60 -10 c");
    expect(content(pages[0])).not.toMatch(/ Do\b/);
    expect(content(pages[1])).toMatch(/ Do\b/);
    expect(raster).toHaveBeenCalledExactlyOnceWith(second, { format: "png" });
    expect(result.warnings).toEqual([expect.stringContaining("Page 2: rendered as an image")]);

    const current = await exportPdf(engine, "current");
    const [activePage] = (await PDFDocument.load(await current.file.arrayBuffer())).getPages();
    expect(activePage.getSize()).toEqual({ width: 240, height: 600 });
  } finally {
    canvas.mockRestore();
    engine.dispose();
  }
});

it("rejects a changed document rather than returning a mixed PDF", async () => {
  const engine = new EditxEngine();
  try {
    await engine.scene.create({ width: 320, height: 240 });
    const id = engine.scene.getPages()[0];
    const block = engine.block.addText(id, 20, 20, 120, 50);
    engine.block.setProperty(block, TEXT_RUNS, [
      { text: "Text", style: { fontFamily: "Custom face" } },
    ]);
    vi.spyOn(engine, "exportPage").mockImplementation(async () => {
      engine.block.setPosition(block, 40, 20);
      return new Blob([Uint8Array.from(atob(PNG), (char) => char.charCodeAt(0))]);
    });
    await expect(exportPdf(engine, "all")).rejects.toThrow("document changed during PDF export");
  } finally {
    engine.dispose();
  }
});
