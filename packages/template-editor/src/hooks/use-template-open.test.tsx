import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TemplateCatalogItem, TemplateCatalogProvider } from "../template-editor.types";
import { createMockEngine } from "../test-utils.test-utils";
import { useDocumentReplacement } from "./use-document-replacement";
import { useTemplateOpen } from "./use-template-open";

const first: TemplateCatalogItem = {
  id: "first",
  label: "First",
  thumbnail: { url: "first.png" },
};
const second: TemplateCatalogItem = {
  id: "second",
  label: "Second",
  thumbnail: { url: "second.png" },
};

function useOpen(
  mock: ReturnType<typeof createMockEngine>,
  provider: TemplateCatalogProvider,
  confirm = vi.fn(() => true),
) {
  const replacement = useDocumentReplacement(mock.engine, confirm);
  return useTemplateOpen(provider, replacement, vi.fn());
}

describe("useTemplateOpen", () => {
  it("keeps the active open when a second card is activated concurrently", async () => {
    let resolveFirst: ((document: { type: "json"; json: string }) => void) | undefined;
    const provider: TemplateCatalogProvider = {
      listCategories: () => ({ items: [] }),
      listTemplates: () => ({ items: [] }),
      getDocument: ({ templateId }) =>
        templateId === "first"
          ? new Promise((resolve) => {
              resolveFirst = resolve;
            })
          : { type: "json", json: '{"id":"second"}' },
    };
    const mock = createMockEngine();
    const { result } = renderHook(() => useOpen(mock, provider));

    act(() => {
      void result.current.open(first);
      void result.current.open(second);
    });
    act(() => resolveFirst?.({ type: "json", json: '{"id":"first"}' }));
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(mock.documentLoadFromString).toHaveBeenCalledExactlyOnceWith('{"id":"first"}');
  });

  it("loads archives and surfaces malformed responses without replacing the document", async () => {
    const getDocument = vi
      .fn()
      .mockResolvedValueOnce({ type: "archive", bytes: new Uint8Array([3]) })
      .mockResolvedValueOnce({ type: "json", bytes: "wrong" });
    const provider: TemplateCatalogProvider = {
      listCategories: () => ({ items: [] }),
      listTemplates: () => ({ items: [] }),
      getDocument,
    };
    const mock = createMockEngine();
    const { result } = renderHook(() => useOpen(mock, provider));

    await act(async () => result.current.open(first));
    expect(mock.documentLoadFromArchive).toHaveBeenCalledWith(new Uint8Array([3]));
    await act(async () => result.current.open(second));
    expect(result.current.error).toContain("malformed");
    expect(mock.documentLoadFromString).not.toHaveBeenCalled();
  });

  it("passes the selected template to dirty confirmation", async () => {
    const provider: TemplateCatalogProvider = {
      listCategories: () => ({ items: [] }),
      listTemplates: () => ({ items: [] }),
      getDocument: () => ({ type: "json", json: "{}" }),
    };
    const mock = createMockEngine();
    const confirm = vi.fn(() => false);
    const { result } = renderHook(() => useOpen(mock, provider, confirm));
    act(() => mock.emitDocumentChanged());
    await act(async () => result.current.open(first));

    expect(confirm).toHaveBeenCalledWith({ reason: "template", template: first });
    expect(mock.documentLoadFromString).not.toHaveBeenCalled();
  });
});
