import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TemplateCatalogProvider } from "../template-editor.types";
import { useTemplateCatalog } from "./use-template-catalog";

const categories = [
  { id: "social", label: "Social" },
  { id: "print", label: "Print" },
];
const item = (id: string) => ({ id, label: id, thumbnail: { url: `${id}.png` } });

function provider(): TemplateCatalogProvider {
  return {
    listCategories: vi.fn(() => ({ items: categories })),
    listTemplates: vi.fn(({ categoryId, query, cursor }) => ({
      items: [item(`${categoryId ?? query}-${cursor ?? "first"}`)],
      nextCursor: cursor ? undefined : "next",
    })),
    getDocument: vi.fn(() => ({ type: "json", json: "{}" })),
  };
}

describe("useTemplateCatalog", () => {
  it("browses category rows and supports category, search, and More requests", async () => {
    const catalog = provider();
    const { result, rerender } = renderHook(
      ({ query, category }) => useTemplateCatalog(catalog, query, category),
      { initialProps: { query: "", category: null as string | null } },
    );
    await waitFor(() => expect(result.current.rows).toHaveLength(2));
    expect(result.current.rows.map((row) => row.category.label)).toEqual(["Social", "Print"]);

    rerender({ query: "", category: "social" });
    await waitFor(() => expect(result.current.rows).toHaveLength(1));
    expect(catalog.listTemplates).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryId: "social" }),
    );
    act(() => result.current.loadMore?.());
    await waitFor(() => expect(result.current.rows[0]?.items).toHaveLength(2));

    rerender({ query: "sale", category: null });
    await waitFor(() =>
      expect(catalog.listTemplates).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: "sale", categoryId: undefined }),
      ),
    );
  });

  it("shows loading, empty, and failure states", async () => {
    let resolveCategories: ((value: { items: readonly [] }) => void) | undefined;
    const catalog = provider();
    catalog.listCategories = () =>
      new Promise((resolve) => {
        resolveCategories = resolve;
      });
    const { result } = renderHook(() => useTemplateCatalog(catalog, "", null));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(resolveCategories).toBeTypeOf("function"));
    act(() => resolveCategories?.({ items: [] }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows).toEqual([]);

    const failed = provider();
    failed.listCategories = () => Promise.reject(new Error("Catalog unavailable"));
    const failedHook = renderHook(() => useTemplateCatalog(failed, "", null));
    await waitFor(() => expect(failedHook.result.current.error).toBe("Catalog unavailable"));
  });

  it("surfaces synchronous category provider failures", async () => {
    const failed = provider();
    failed.listCategories = () => {
      throw new Error("Synchronous failure");
    };
    const { result } = renderHook(() => useTemplateCatalog(failed, "", null));

    await waitFor(() => expect(result.current.error).toBe("Synchronous failure"));
  });

  it("suppresses stale results when a provider ignores abort signals", async () => {
    let resolveOld: ((value: { items: readonly typeof categories }) => void) | undefined;
    const old = provider();
    old.listCategories = () =>
      new Promise((resolve) => {
        resolveOld = resolve;
      });
    const next = provider();
    next.listCategories = () => ({ items: [{ id: "new", label: "New" }] });
    const { result, rerender } = renderHook(({ source }) => useTemplateCatalog(source, "", null), {
      initialProps: { source: old },
    });
    rerender({ source: next });
    await waitFor(() => expect(result.current.categories[0]?.id).toBe("new"));
    act(() => resolveOld?.({ items: categories }));
    expect(result.current.categories[0]?.id).toBe("new");
  });

  it("suppresses stale search results when listTemplates ignores abort", async () => {
    let resolveOld: ((value: { items: readonly ReturnType<typeof item>[] }) => void) | undefined;
    const catalog = provider();
    catalog.listTemplates = ({ query }) =>
      query === "old"
        ? new Promise((resolve) => {
            resolveOld = resolve;
          })
        : { items: [item(query ?? "browse")] };
    const { result, rerender } = renderHook(
      ({ query }) => useTemplateCatalog(catalog, query, null),
      { initialProps: { query: "old" } },
    );
    await waitFor(() => expect(catalog.listCategories).toHaveBeenCalled());
    rerender({ query: "new" });
    await waitFor(() => expect(result.current.rows[0]?.items[0]?.id).toBe("new"));
    act(() => resolveOld?.({ items: [item("stale")] }));
    expect(result.current.rows[0]?.items[0]?.id).toBe("new");
  });
});
