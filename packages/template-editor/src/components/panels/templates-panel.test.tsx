import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDocumentReplacement } from "../../hooks/use-document-replacement";
import type { TemplateCatalogProvider } from "../../template-editor.types";
import { createMockEngine } from "../../test-utils.test-utils";
import { TemplatesPanel } from "./templates-panel.component";

const provider: TemplateCatalogProvider = {
  listCategories: () => ({ items: [{ id: "social", label: "Social" }] }),
  listTemplates: vi.fn(({ query, categoryId, cursor }) => ({
    items: [
      {
        id: `${query ?? categoryId ?? "all"}-${cursor ?? "one"}`,
        label: query ? `Result ${query}` : "Launch poster",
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
  return <TemplatesPanel provider={props.source} replacement={replacement} onOpened={vi.fn()} />;
}

describe("TemplatesPanel", () => {
  it("renders accessible category rows, More, search, and focusable template controls", async () => {
    render(<Fixture source={provider} />);
    const open = await screen.findByRole("button", { name: "Open Launch poster" });
    open.focus();
    expect(open).toHaveFocus();
    expect(screen.getByRole("region", { name: "Social" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More", exact: true })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /More Social templates/ }));
    await waitFor(() =>
      expect(provider.listTemplates).toHaveBeenLastCalledWith(
        expect.objectContaining({ categoryId: "social" }),
      ),
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), {
      target: { value: "sale" },
    });
    expect(await screen.findByRole("button", { name: "Open Result sale" })).toBeInTheDocument();
    expect(provider.listTemplates).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: "sale", categoryId: undefined }),
    );
    fireEvent.click(screen.getByRole("button", { name: "All", exact: true }));
    expect(screen.getByRole("searchbox", { name: "Search templates" })).toHaveValue("");
    expect(await screen.findByRole("button", { name: "Open Launch poster" })).toBeInTheDocument();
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

    const failed: TemplateCatalogProvider = {
      ...provider,
      listCategories: vi
        .fn(provider.listCategories)
        .mockRejectedValueOnce(new Error("Service failed")),
    };
    view.rerender(<Fixture source={failed} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Service failed");
    fireEvent.click(screen.getByRole("button", { name: "Retry loading templates" }));
    expect(await screen.findByRole("button", { name: "Open Launch poster" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
