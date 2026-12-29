import { EditxEngine } from "@editx/engine";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createMockEngine } from "../test-utils.test-utils";
import { useDocumentReplacement } from "./use-document-replacement";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("useDocumentReplacement", () => {
  it("prompts only when dirty and preserves the document when declined", async () => {
    const mock = createMockEngine();
    const confirm = vi.fn(() => false);
    const { result } = renderHook(() => useDocumentReplacement(mock.engine, confirm));
    act(() => mock.emitDocumentChanged());

    await act(async () => {
      expect(
        await result.current.replace(
          { type: "json", json: '{"kind":"editx-document"}' },
          { reason: "import", fileName: "draft.editx.json" },
        ),
      ).toBe(false);
    });

    expect(confirm).toHaveBeenCalledWith({ reason: "import", fileName: "draft.editx.json" });
    expect(mock.documentLoadFromString).not.toHaveBeenCalled();
  });

  it("loads JSON, clears selection and history, and resets dirty after acceptance", async () => {
    const mock = createMockEngine();
    const confirm = vi.fn(() => true);
    const { result } = renderHook(() => useDocumentReplacement(mock.engine, confirm));
    act(() => mock.emitDocumentChanged());

    await act(async () => {
      await result.current.replace(
        { type: "json", json: '{"kind":"editx-document"}' },
        {
          reason: "template",
          template: { id: "poster", label: "Poster", thumbnail: { url: "poster.png" } },
        },
      );
      await result.current.replace(
        { type: "archive", bytes: new Uint8Array([1, 2]) },
        { reason: "import", fileName: "saved.editx" },
      );
    });

    expect(confirm).toHaveBeenCalledOnce();
    expect(mock.documentLoadFromString).toHaveBeenCalledOnce();
    expect(mock.documentLoadFromArchive).toHaveBeenCalledWith(new Uint8Array([1, 2]));
    expect(mock.engine.block.deselectAll).toHaveBeenCalledTimes(2);
    expect(mock.engine.clearHistory).toHaveBeenCalledTimes(2);
  });

  it("surfaces validation failures without clearing replacement state", async () => {
    const mock = createMockEngine();
    mock.documentLoadFromString.mockRejectedValue(new Error("Invalid document"));
    const { result } = renderHook(() => useDocumentReplacement(mock.engine));

    await expect(
      act(() =>
        result.current.replace(
          { type: "json", json: "malformed" },
          { reason: "import", fileName: "bad.json" },
        ),
      ),
    ).rejects.toThrow("Invalid document");
    expect(mock.engine.clearHistory).not.toHaveBeenCalled();
    expect(mock.engine.block.deselectAll).not.toHaveBeenCalled();
  });

  it("serializes all replacement preparation and loading", async () => {
    const mock = createMockEngine();
    let resolveDocument: ((document: { type: "json"; json: string }) => void) | undefined;
    const { result } = renderHook(() => useDocumentReplacement(mock.engine));
    let first: Promise<boolean> | undefined;
    act(() => {
      first = result.current.run(
        { reason: "import", fileName: "first.json" },
        () =>
          new Promise((resolve) => {
            resolveDocument = resolve;
          }),
      );
    });

    expect(result.current.busy).toBe(true);
    await expect(
      result.current.replace(
        { type: "json", json: '{"id":"second"}' },
        { reason: "import", fileName: "second.json" },
      ),
    ).resolves.toBe(false);
    await act(async () => {
      resolveDocument?.({ type: "json", json: '{"id":"first"}' });
      await first;
    });

    expect(mock.documentLoadFromString).toHaveBeenCalledOnce();
    expect(mock.documentLoadFromString).toHaveBeenCalledWith('{"id":"first"}');
    expect(result.current.busy).toBe(false);
  });

  it("releases canceled preparation even if the provider is still pending", async () => {
    const mock = createMockEngine();
    const controller = new AbortController();
    const pending = deferred<{ type: "json"; json: string }>();
    const request = { reason: "import", fileName: "draft.json" } as const;
    const { result } = renderHook(() => useDocumentReplacement(mock.engine));
    let first: Promise<boolean> | undefined;

    act(() => {
      first = result.current.run(request, () => pending.promise, controller.signal);
    });
    act(() => controller.abort());
    expect(result.current.busy).toBe(false);
    await act(async () => {
      await result.current.replace({ type: "json", json: '{"id":"new"}' }, request);
      pending.resolve({ type: "json", json: '{"id":"stale"}' });
      expect(await first).toBe(false);
    });

    expect(mock.documentLoadFromString).toHaveBeenCalledExactlyOnceWith('{"id":"new"}');
  });

  it("holds the lock and completes cleanup if canceled during an engine load", async () => {
    const mock = createMockEngine();
    const controller = new AbortController();
    const loaded = deferred<void>();
    const request = { reason: "import", fileName: "draft.json" } as const;
    mock.documentLoadFromString.mockReturnValueOnce(loaded.promise);
    const { result } = renderHook(() => useDocumentReplacement(mock.engine));
    let first: Promise<boolean> | undefined;

    await act(async () => {
      first = result.current.replace({ type: "json", json: "{}" }, request, controller.signal);
    });
    expect(mock.documentLoadFromString).toHaveBeenCalledOnce();
    act(() => controller.abort());
    expect(result.current.busy).toBe(true);
    await expect(result.current.replace({ type: "json", json: "{}" }, request)).resolves.toBe(
      false,
    );
    await act(async () => {
      loaded.resolve();
      expect(await first).toBe(true);
    });

    expect(mock.documentLoadFromString).toHaveBeenCalledOnce();
    expect(mock.engine.clearHistory).toHaveBeenCalledOnce();
    expect(result.current.busy).toBe(false);
  });

  it("does not load after unmount while confirmation is pending", async () => {
    const mock = createMockEngine();
    const confirmation = deferred<boolean>();
    const confirm = vi.fn(() => confirmation.promise);
    const { result, unmount } = renderHook(() => useDocumentReplacement(mock.engine, confirm));
    act(() => mock.emitDocumentChanged());
    let replacing: Promise<boolean> | undefined;
    act(() => {
      replacing = result.current.replace(
        { type: "json", json: "{}" },
        { reason: "import", fileName: "pending.json" },
      );
    });

    await waitFor(() => expect(confirm).toHaveBeenCalledOnce());
    unmount();
    confirmation.resolve(true);
    await replacing;

    expect(mock.documentLoadFromString).not.toHaveBeenCalled();
  });

  it("preserves every page in a loaded multi-page design", async () => {
    const source = new EditxEngine();
    await source.scene.create();
    source.scene.addPage();
    const target = new EditxEngine();
    await target.scene.create();
    const { result } = renderHook(() => useDocumentReplacement(target));

    await act(async () => {
      await result.current.replace(
        { type: "json", json: source.document.saveToString() },
        {
          reason: "template",
          template: { id: "campaign", label: "Campaign", thumbnail: { url: "preview.png" } },
        },
      );
    });

    expect(target.scene.getPages()).toHaveLength(2);
    expect(target.canUndo()).toBe(false);
    source.dispose();
    target.dispose();
  });
});
