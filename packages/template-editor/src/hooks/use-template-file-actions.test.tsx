import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockEngine } from "../test-utils.test-utils";
import { useTemplateFileActions } from "./use-template-file-actions";

const { downloadFile } = vi.hoisted(() => ({ downloadFile: vi.fn() }));
vi.mock("../utils/download-file", () => ({
  downloadFile,
  safeFilename: (name: string) => name,
  toArrayBuffer: () => new ArrayBuffer(0),
}));

beforeEach(() => downloadFile.mockClear());

describe("useTemplateFileActions", () => {
  it("saves a JSON snapshot through the host callback without clearing history", async () => {
    const mock = createMockEngine();
    const onSave = vi.fn(() => Promise.resolve());
    const { result } = renderHook(() => useTemplateFileActions(mock.engine, { onSave }));

    await act(async () => result.current.save());

    expect(onSave).toHaveBeenCalledWith({
      kind: "editx-document-json",
      documentId: "test-document",
      json: '{"kind":"editx-document","schemaVersion":1}',
    });
    expect(mock.engine.clearHistory).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });

  it("surfaces host save errors and permits retry", async () => {
    const mock = createMockEngine();
    const onSave = vi.fn().mockRejectedValueOnce(new Error("Storage unavailable"));
    const { result, rerender } = renderHook(
      ({ callback }) => useTemplateFileActions(mock.engine, { onSave: callback }),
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
    const { result } = renderHook(() => useTemplateFileActions(mock.engine, {}));
    const file = new File(['{"kind":"editx-document"}'], "poster.editx.json");

    await act(async () => result.current.importFile(file));

    expect(mock.documentLoadFromString).toHaveBeenCalledWith('{"kind":"editx-document"}');
    expect(result.current.error).toBeNull();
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
    const { result } = renderHook(() => useTemplateFileActions(mock.engine, {}));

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
    const { result } = renderHook(() => useTemplateFileActions(mock.engine, {}));

    await act(async () => result.current.exportArchive());
    act(() => mock.emitDocumentChanged());
    act(() => result.current.confirmPartialArchive());

    expect(downloadFile).not.toHaveBeenCalled();
    expect(result.current.error?.message).toContain("document changed");
  });
});
