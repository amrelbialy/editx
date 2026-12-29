import { TooltipProvider } from "@editx/ui";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ImageResultsGrid } from "./image-results-grid.component";

describe("ImageResultsGrid", () => {
  afterEach(cleanup);

  it("shows a skeleton per photo, then a placeholder icon if the photo fails", () => {
    const items = [
      { id: "a", label: "Beach", thumbnailUrl: "a.jpg" },
      { id: "b", label: "Forest", thumbnailUrl: "b.jpg" },
    ];
    render(
      <TooltipProvider>
        <ImageResultsGrid items={items} onSelect={() => {}} />
      </TooltipProvider>,
    );

    const beach = screen.getByRole("button", { name: "Beach" });
    const forest = screen.getByRole("button", { name: "Forest" });
    expect(beach.querySelector("[data-thumbnail-loading]")).toBeInTheDocument();

    fireEvent.load(beach.querySelector("img")!);
    expect(beach.querySelector("[data-thumbnail-loading]")).not.toBeInTheDocument();

    fireEvent.error(forest.querySelector("img")!);
    expect(forest.querySelector("img, [data-thumbnail-loading]")).not.toBeInTheDocument();
    expect(forest.querySelector("[data-thumbnail-fallback]")).toBeInTheDocument();
  });
});
