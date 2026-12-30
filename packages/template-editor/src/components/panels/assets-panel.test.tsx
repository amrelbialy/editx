import { TooltipProvider } from "@editx/ui";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssetSource, AssetSourceItem, SourceListResult } from "../../template-editor.types";
import { createMockEngine } from "../../test-utils.test-utils";
import { AssetsPanel } from "./assets-panel.component";

describe("Images panel", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("opens a source gallery and appends the next page on scroll without replacing existing tiles", async () => {
    const landscape = { id: "coast", label: "Coast", width: 600, height: 400 };
    const portrait = { id: "trees", label: "Trees", width: 400, height: 600 };
    const firstPage = [
      landscape,
      ...["Lake", "Field", "Dunes"].map((label) => ({ id: label, label })),
    ];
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
    let releasePage: (() => void) | undefined;
    const source: AssetSource = {
      id: "photos",
      label: "Photo library",
      list: ({ cursor }) =>
        cursor
          ? new Promise<SourceListResult<AssetSourceItem>>((resolve) => {
              releasePage = () => resolve({ items: [portrait] });
            })
          : { items: firstPage, nextCursor: "next" },
      resolve: vi.fn(),
    };
    render(
      <TooltipProvider>
        <AssetsPanel engine={createMockEngine().engine} run={vi.fn()} sources={[source]} />
      </TooltipProvider>,
    );

    const more = await screen.findByRole("button", { name: "More Photo library" });
    expect(screen.getByRole("heading", { name: "Image Uploads" })).toBeInTheDocument();
    expect(intersect).toBeUndefined();
    fireEvent.click(more);
    const tile = screen.getByRole("button", { name: "Coast" });
    expect(screen.getByRole("button", { name: "Dunes" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More Photo library" })).not.toBeInTheDocument();
    expect(intersect).toBeTypeOf("function");
    act(() => intersect?.());
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Coast" })).toBe(tile);

    releasePage?.();
    const nextTile = await screen.findByRole("button", { name: "Trees" });
    expect(screen.getByRole("button", { name: "Coast" })).toBe(tile);
    expect(nextTile.style.gridRowEnd).not.toBe(tile.style.gridRowEnd);
    fireEvent.click(screen.getByRole("button", { name: "Images" }));
    expect(screen.getByRole("button", { name: "More Photo library" })).toBeInTheDocument();
  });

  it("offers a file picker when no upload source is registered", () => {
    render(<AssetsPanel engine={createMockEngine().engine} run={vi.fn()} sources={[]} />);

    expect(screen.getByRole("button", { name: "Add File" })).toBeEnabled();
    expect(screen.queryByText("No images found.")).not.toBeInTheDocument();
  });
});
