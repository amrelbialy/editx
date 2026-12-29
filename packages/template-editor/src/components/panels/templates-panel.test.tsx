import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDocumentReplacement } from "../../hooks/use-document-replacement";
import type { TemplateCatalogProvider } from "../../template-editor.types";
import { createMockEngine } from "../../test-utils.test-utils";
import { TemplatesPanel } from "./templates-panel.component";

const provider: TemplateCatalogProvider = {
  listCategories: () => ({
    items: [
      { id: "social", label: "Social" },
      { id: "print", label: "Print" },
    ],
  }),
  listTemplates: vi.fn(({ query, categoryId, cursor }) => ({
    items: [
      {
        id: `${query ?? categoryId ?? "all"}-${cursor ?? "one"}`,
        label: query ? `Result ${query}` : categoryId === "print" ? "Brochure" : "Launch poster",
        thumbnail: { url: "poster.png", alt: "Poster preview" },
      },
    ],
    nextCursor: cursor ? undefined : "next",
  })),
  getDocument: () => ({ type: "json", json: "{}" }),
};

function Fixture(props: { source?: TemplateCatalogProvider }) {
  const mock = createMockEngine();
  const replacement = useDocumentReplacement(mock.engine);
  return <TemplatesPanel provider={props.source} replacement={replacement} />;
}

describe("TemplatesPanel", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows a placeholder for a failed thumbnail without disabling its template", async () => {
    const getDocument = vi.fn(provider.getDocument);
    render(<Fixture source={{ ...provider, getDocument }} />);
    const card = await screen.findByRole("button", { name: "Open Launch poster" });
    expect(card.querySelector("[data-thumbnail-loading]")).toBeInTheDocument();
    const brochure = screen.getByRole("button", { name: "Open Brochure" });
    fireEvent.load(brochure.querySelector("img")!);
    expect(within(brochure).getByRole("img", { name: "Poster preview" })).toBeVisible();
    expect(brochure.querySelector("[data-thumbnail-loading]")).not.toBeInTheDocument();
    fireEvent.error(card.querySelector("img")!);
    expect(card.querySelector("img, [data-thumbnail-loading]")).not.toBeInTheDocument();
    expect(card.querySelector("[data-thumbnail-fallback]")).toBeInTheDocument();
    expect(within(card).getByText("Launch poster")).toBeVisible();
    fireEvent.click(card);
    await waitFor(() =>
      expect(getDocument).toHaveBeenCalledWith(
        expect.objectContaining({ templateId: "social-one" }),
      ),
    );
  });

  it("opens a category gallery from its preview and returns to all categories", async () => {
    render(<Fixture source={provider} />);
    const social = await screen.findByRole("region", { name: "Social" });
    const open = within(social).getByRole("button", { name: "Open Launch poster" });
    open.focus();
    expect(open).toHaveFocus();
    expect(screen.getByRole("region", { name: "Print" })).toBeInTheDocument();

    fireEvent.click(within(social).getByRole("button", { name: "More Social templates" }));
    const back = screen.getByRole("button", { name: "Back to Templates" });
    expect(back).toHaveFocus();
    expect(screen.queryByRole("region", { name: "Print" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More Social templates" })).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Open Launch poster" })).toBeInTheDocument();
    expect(provider.listTemplates).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryId: "social" }),
    );

    fireEvent.click(back);
    expect(screen.getByRole("searchbox", { name: "Search templates" })).toHaveFocus();
    expect(
      await screen.findByRole("button", { name: "More Social templates" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Print" })).toBeInTheDocument();
  });

  it("searches across categories from a gallery and clears the query when going back", async () => {
    render(<Fixture source={provider} />);
    fireEvent.click(await screen.findByRole("button", { name: "More Print templates" }));
    expect(await screen.findByRole("button", { name: "Open Brochure" })).toBeInTheDocument();

    const search = screen.getByRole("searchbox", { name: "Search templates" });
    fireEvent.change(search, { target: { value: "sale" } });
    const results = screen.getByRole("region", { name: "Search results" });
    expect(
      await within(results).findByRole("button", { name: "Open Result sale" }),
    ).toBeInTheDocument();
    expect(provider.listTemplates).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: "sale", categoryId: undefined }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Back to Templates" }));
    expect(search).toHaveValue("");
    expect(await screen.findByRole("button", { name: "More Print templates" })).toBeInTheDocument();
  });

  it("appends pages on scroll only in the gallery and keeps cards usable while loading", async () => {
    let intersect: (() => void) | undefined;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          intersect = () => callback([{ isIntersecting: true }]);
        }
        observe() {}
        disconnect() {}
      },
    );
    type Page = Awaited<ReturnType<TemplateCatalogProvider["listTemplates"]>>;
    let releasePage: (() => void) | undefined;
    const listTemplates = vi.fn<TemplateCatalogProvider["listTemplates"]>((request) => {
      if (request.cursor) {
        return new Promise<Page>((_resolve, reject) => {
          releasePage = () => reject(new Error("Next page failed"));
        });
      }
      return provider.listTemplates(request);
    });
    render(<Fixture source={{ ...provider, listTemplates }} />);
    const more = await screen.findByRole("button", { name: "More Social templates" });
    expect(intersect).toBeUndefined();
    fireEvent.click(more);
    const first = await screen.findByRole("button", { name: "Open Launch poster" });

    act(() => intersect?.());
    expect(listTemplates).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryId: "social", cursor: "next" }),
    );
    expect(first).toBeEnabled();
    expect(screen.getByRole("status")).toBeInTheDocument();

    releasePage?.();
    expect(await screen.findByRole("alert")).toHaveTextContent("Next page failed");
    listTemplates.mockResolvedValueOnce({
      items: [{ id: "flyer", label: "Flyer", thumbnail: { url: "flyer.png" } }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Retry loading templates" }));
    expect(listTemplates).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryId: "social", cursor: "next" }),
    );
    expect(await screen.findByRole("button", { name: "Open Flyer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open Launch poster" })).toBe(first);
  });

  it("shows host-owned absence, loading, empty, and failure feedback", async () => {
    const view = render(<Fixture />);
    expect(screen.getByText("No template catalog is available.")).toBeInTheDocument();

    let resolve: ((value: { items: readonly [] }) => void) | undefined;
    const loading: TemplateCatalogProvider = {
      ...provider,
      listCategories: () =>
        new Promise((done) => {
          resolve = done;
        }),
    };
    view.rerender(<Fixture source={loading} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading templates");
    await waitFor(() => expect(resolve).toBeTypeOf("function"));
    resolve?.({ items: [] });
    expect(await screen.findByText("No templates found.")).toBeInTheDocument();

    const listCategories = vi
      .fn(provider.listCategories)
      .mockRejectedValueOnce(new Error("Service failed"));
    const failed: TemplateCatalogProvider = { ...provider, listCategories };
    view.rerender(<Fixture source={failed} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Service failed");
    const retry = screen.getByRole("button", { name: "Retry loading templates" });
    fireEvent.click(retry);
    await waitFor(() => expect(listCategories).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("button", { name: "Open Launch poster" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
