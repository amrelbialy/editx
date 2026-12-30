import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateEditorProps } from "../template-editor.types";
import { createMockEngine } from "../test-utils.test-utils";
import { useDocumentReplacement } from "./use-document-replacement";
import { useTemplateFileActions } from "./use-template-file-actions";

const { downloadFile } = vi.hoisted(() => ({ downloadFile: vi.fn() }));
vi.mock("../utils/download-file", () => ({
  downloadFile,
  safeFilename: (name: string) => name,
  toArrayBuffer: () => new ArrayBuffer(0),
}));

beforeEach(() => downloadFile.mockClear());

function useActions(
  engine: ReturnType<typeof createMockEngine>["engine"],
  props: TemplateEditorProps,
) {
  const replacement = useDocumentReplacement(engine, props.confirmDocumentReplacement);
  return useTemplateFileActions(engine, props, replacement);
}

describe("useTemplateFileActions", () => {
  it("saves a JSON snapshot through the host callback without clearing history", async () => {
    const mock = createMockEngine();
    const onSave = vi.fn(() => Promise.resolve());
    const { result } = renderHook(() => useActions(mock.engine, { onSave }));

    await act(async () => result.current.save());

    expect(onSave).toHaveBeenCalledWith({
      kind: "editx-document-json",
      documentId: "test-document",
      json: '{"kind":"editx-document","schemaVersion":1}',
    });
    expect(mock.engine.clearHistory).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });

  it("downloads the design when the host has no save callback", async () => {
    const mock = createMockEngine();
    const { result } = renderHook(() => useActions(mock.engine, {}));

    await act(async () => result.current.save());

    expect(downloadFile).toHaveBeenCalledOnce();
    expect(downloadFile.mock.calls[0][1]).toMatch(/\.editx\.json$/);
  });

  it("surfaces host save errors and permits retry", async () => {
    const mock = createMockEngine();
    const onSave = vi.fn().mockRejectedValueOnce(new Error("Storage unavailable"));
    const { result, rerender } = renderHook(
      ({ callback }) => useActions(mock.engine, { onSave: callback }),
      { initialProps: { callback: onSave } },
    );

    await act(async () => result.current.save());
    expect(result.current.error?.message).toBe("Storage unavailable");

    const retry = vi.fn(() => Promise.resolve());
    rerender({ callback: retry });
    await act(async () => result.current.save());
    expect(retry).toHaveBeenCalledOnce();
    expect(result.current.error).toBeNull();
  });

  it("loads JSON imports through the validated document loader", async () => {
    const mock = createMockEngine();
    const { result } = renderHook(() => useActions(mock.engine, {}));
    const file = new File(['{"kind":"editx-document"}'], "poster.editx.json");

    await act(async () => result.current.importFile(file));

    expect(mock.documentLoadFromString).toHaveBeenCalledWith('{"kind":"editx-document"}');
    expect(mock.engine.clearHistory).toHaveBeenCalledOnce();
    expect(result.current.error).toBeNull();
  });

  it("uses shared dirty replacement confirmation for imports", async () => {
    const mock = createMockEngine();
    const confirmDocumentReplacement = vi.fn(() => false);
    const { result } = renderHook(() => useActions(mock.engine, { confirmDocumentReplacement }));
    act(() => mock.emitDocumentChanged());

    await act(async () => result.current.importFile(new File(["{}"], "campaign.editx.json")));

    expect(confirmDocumentReplacement).toHaveBeenCalledWith({
      reason: "import",
      fileName: "campaign.editx.json",
    });
    expect(mock.documentLoadFromString).not.toHaveBeenCalled();
  });

  it("publishes a conversion import report only after replacement is accepted", async () => {
    const mock = createMockEngine();
    const confirmDocumentReplacement = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const { result } = renderHook(() =>
      useActions(mock.engine, {
        confirmDocumentReplacement,
        fileFormats: {
          importFile: async () => ({
            document: { type: "json", json: "{}" },
            warnings: ["Image mask not retained", "Image mask not retained"],
          }),
          exportFile: vi.fn(),
        },
      }),
    );
    const file = new File([""], "poster.pptx");
    act(() => mock.emitDocumentChanged());

    await act(async () => result.current.conversion?.importFile(file));
    expect(mock.documentLoadFromString).not.toHaveBeenCalled();
    expect(result.current.conversion?.report).toBeNull();

    await act(async () => result.current.conversion?.importFile(file));
    expect(mock.documentLoadFromString).toHaveBeenCalledWith("{}");
    expect(result.current.conversion?.report).toEqual({
      operation: "import",
      filename: file.name,
      warnings: ["Image mask not retained"],
    });
  });

  it("downloads a converted file and allows dismissing one or all warnings", async () => {
    const mock = createMockEngine();
    const file = new Blob(["<svg/>"]);
    const exportFile = vi.fn(async () => ({
      file,
      filename: "poster.svg",
      warnings: ["Some layers were skipped", "Some styling was lost"],
    }));
    const { result } = renderHook(() =>
      useActions(mock.engine, { fileFormats: { importFile: vi.fn(), exportFile } }),
    );

    await act(async () => result.current.conversion?.exportFile("svg"));

    expect(exportFile).toHaveBeenCalledWith(mock.engine, "svg");
    expect(downloadFile).toHaveBeenCalledWith(file, "poster.svg");
    act(() => result.current.conversion?.dismissWarning("Some layers were skipped"));
    expect(result.current.conversion?.report?.warnings).toEqual(["Some styling was lost"]);

    act(() => result.current.conversion?.dismissWarning());
    expect(result.current.conversion?.report).toMatchObject({
      filename: "poster.svg",
      warnings: [],
    });

    await act(async () => result.current.conversion?.exportFile("svg"));
    expect(result.current.conversion?.report?.warnings).toHaveLength(2);
  });

  it("downloads the chosen PDF scope and reports its fallback warnings", async () => {
    const mock = createMockEngine();
    const file = new Blob(["pdf"], { type: "application/pdf" });
    const exportPdf = vi.fn(async () => ({
      file,
      filename: "poster.pdf",
      warnings: ["Page 2 was rasterized"],
    }));
    const { result } = renderHook(() =>
      useActions(mock.engine, {
        fileFormats: { importFile: vi.fn(), exportFile: vi.fn(), exportPdf },
      }),
    );
    await act(async () => {
      expect(await result.current.conversion?.exportPdf?.("all")).toBe(true);
    });
    expect(exportPdf).toHaveBeenCalledExactlyOnceWith(mock.engine, "all");
    expect(downloadFile).toHaveBeenCalledWith(file, "poster.pdf");
    expect(result.current.conversion?.report?.warnings).toEqual(["Page 2 was rasterized"]);
    exportPdf.mockRejectedValueOnce(new Error("PDF export failed"));
    await act(async () => {
      expect(await result.current.conversion?.exportPdf?.("current")).toBeUndefined();
    });
    expect(result.current.error?.message).toBe("PDF export failed");
  });

  it("invalidates a pending import when the editor unmounts", async () => {
    const mock = createMockEngine();
    let resolveBytes: ((bytes: ArrayBuffer) => void) | undefined;
    const file = new File(["ignored"], "campaign.editx.json");
    file.arrayBuffer = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveBytes = resolve;
        }),
    );
    const { result, unmount } = renderHook(() => useActions(mock.engine, {}));
    let importing: Promise<void> | undefined;
    act(() => {
      importing = result.current.importFile(file);
    });

    unmount();
    resolveBytes?.(new TextEncoder().encode("{}").buffer);
    await importing;

    expect(mock.documentLoadFromString).not.toHaveBeenCalled();
    expect(mock.engine.clearHistory).not.toHaveBeenCalled();
  });

  it("requires explicit review before exporting a partial archive", async () => {
    const mock = createMockEngine();
    Object.assign(mock.engine.document, {
      saveToPortableArchive: vi.fn(() =>
        Promise.resolve({
          bytes: new Uint8Array([1, 2]),
          report: {
            selfContained: false,
            resources: {
              missing: [
                {
                  resource: { type: "image", sourceId: "media", assetId: "hero" },
                  reason: "unresolved",
                  message: "Hero image could not be embedded",
                },
              ],
            },
          },
        }),
      ),
    });
    const { result } = renderHook(() => useActions(mock.engine, {}));

    await act(async () => result.current.exportArchive());

    expect(result.current.archiveReview?.missing).toHaveLength(1);
    expect(downloadFile).not.toHaveBeenCalled();
    act(() => result.current.confirmPartialArchive());

    expect(downloadFile).toHaveBeenCalledOnce();
    expect(downloadFile.mock.calls[0]?.[1]).toBe("Test template-partial.editx");
    expect(result.current.archiveReview).toBeNull();
  });

  it("rejects a partial archive after its source document changes", async () => {
    const mock = createMockEngine();
    Object.assign(mock.engine.document, {
      saveToPortableArchive: vi.fn(() =>
        Promise.resolve({
          bytes: new Uint8Array([1]),
          report: {
            selfContained: false,
            resources: {
              missing: [
                {
                  resource: { type: "image", sourceId: "media", assetId: "hero" },
                  reason: "unresolved",
                  message: "Hero image could not be embedded",
                },
              ],
            },
          },
        }),
      ),
    });
    const { result } = renderHook(() => useActions(mock.engine, {}));

    await act(async () => result.current.exportArchive());
    act(() => mock.emitDocumentChanged());
    act(() => result.current.confirmPartialArchive());

    expect(downloadFile).not.toHaveBeenCalled();
    expect(result.current.error?.message).toContain("document changed");
  });
});
