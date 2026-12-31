import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { createMockEngine } from "../test-utils.test-utils";
import { downloadFile } from "./download-file";
import { exportTemplatePages } from "./export-pages";

vi.mock("./download-file", () => ({
  downloadFile: vi.fn(),
  safeFilename: (name: string) => name,
  toArrayBuffer: (bytes: Uint8Array) => {
    const buffer = new ArrayBuffer(bytes.length);
    new Uint8Array(buffer).set(bytes);
    return buffer;
  },
}));

describe("exportTemplatePages", () => {
  it("exports a regular design without calling template preflight", async () => {
    const { engine } = createMockEngine();
    Object.assign(engine.document, { getProperties: () => ({ kind: "editx-document" }) });
    const preflight = vi.spyOn(engine.template, "getPreflightReport").mockImplementation(() => {
      throw new Error("The current document is not a template");
    });
    engine.scene.getCurrentPage = () => 1;
    const image = new Blob(["image"], { type: "image/png" });
    const exportPage = vi.fn(async () => image);
    Object.assign(engine, { exportPage });

    await exportTemplatePages(engine, { mode: "current" }, { format: "png" });

    expect(preflight).not.toHaveBeenCalled();
    expect(exportPage).toHaveBeenCalledWith(1, { format: "png" });
    expect(downloadFile).toHaveBeenCalledWith(image, "Test template.png");
  });

  it("rejects final image export when template preflight is not ready", async () => {
    const { engine } = createMockEngine();
    const exportPage = vi.fn();
    Object.assign(engine, { exportPage });
    engine.template.getPreflightReport = () => ({
      ready: false,
      errors: [{ message: "Required image is missing" }],
    });

    await expect(
      exportTemplatePages(engine, { mode: "current" }, { format: "png" }),
    ).rejects.toThrow("Required image is missing");
    expect(exportPage).not.toHaveBeenCalled();
  });

  it("rejects stale image output when document edits occur while rendering", async () => {
    const { engine, emitDocumentChanged } = createMockEngine();
    engine.scene.getCurrentPage = () => 1;
    engine.template.getPreflightReport = () => ({ ready: true, errors: [] });
    let resolveExport: ((blob: Blob) => void) | undefined;
    Object.assign(engine, {
      exportPage: vi.fn(
        () =>
          new Promise<Blob>((resolve) => {
            resolveExport = resolve;
          }),
      ),
    });

    const exporting = exportTemplatePages(engine, { mode: "current" }, { format: "png" });
    emitDocumentChanged();
    resolveExport?.(new Blob(["image"], { type: "image/png" }));

    await expect(exporting).rejects.toThrow("document changed during export");
  });

  it("exports selected pages in document order as a ZIP", async () => {
    const { engine } = createMockEngine();
    engine.scene.getPages = () => [2, 1];
    engine.scene.getPageProperties = (id) => ({ name: id === 2 ? "Second page" : "First page" });
    engine.template.getPreflightReport = () => ({ ready: true, errors: [] });
    Object.assign(engine, {
      exportPage: vi.fn(async (id: number) => new Blob([String(id)], { type: "image/png" })),
    });
    const download = vi.mocked(downloadFile);
    download.mockClear();

    await exportTemplatePages(engine, { mode: "selected", ids: [1, 2] }, { format: "png" });

    const archive = download.mock.calls[0]?.[0];
    expect(archive).toBeInstanceOf(Blob);
    const files = unzipSync(new Uint8Array(await archive!.arrayBuffer()));
    expect(Object.keys(files)).toEqual(["01-Second page.png", "02-First page.png"]);
    expect(new TextDecoder().decode(files["01-Second page.png"])).toBe("2");
    expect(new TextDecoder().decode(files["02-First page.png"])).toBe("1");
  });
});
