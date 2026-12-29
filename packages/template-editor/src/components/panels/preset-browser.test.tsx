import { TooltipProvider } from "@editx/ui";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PresetBrowser } from "./preset-browser.component";

const groups = [
  {
    id: "filled",
    label: "Filled",
    presets: [
      { id: "f1", label: "Square" },
      { id: "f2", label: "Circle" },
      { id: "f3", label: "Star" },
      { id: "f4", label: "Heart" },
    ],
  },
  { id: "outline", label: "Outline", presets: [{ id: "o1", label: "Ring" }] },
];

describe("PresetBrowser", () => {
  afterEach(cleanup);

  it("opens a focused category from More and returns with Back", () => {
    const onSelect = vi.fn();
    render(
      <TooltipProvider>
        <PresetBrowser
          label="Shapes"
          groups={groups}
          renderThumbnail={() => null}
          onSelect={onSelect}
        />
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "More Filled" }));
    const focused = screen.getByRole("region", { name: "Filled" });
    expect(within(focused).getAllByRole("button")).toHaveLength(4);
    expect(screen.queryByRole("region", { name: "Outline" })).not.toBeInTheDocument();

    fireEvent.click(within(focused).getByRole("button", { name: "Heart" }));
    expect(onSelect).toHaveBeenCalledWith(groups[0].presets[3]);

    fireEvent.click(screen.getByRole("button", { name: "Back to Shapes" }));
    expect(screen.getByRole("region", { name: "Outline" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back to Shapes" })).not.toBeInTheDocument();
  });

  it("filters categories by search", () => {
    render(
      <TooltipProvider>
        <PresetBrowser
          label="Shapes"
          groups={groups}
          renderThumbnail={() => null}
          onSelect={() => {}}
        />
      </TooltipProvider>,
    );

    fireEvent.change(screen.getByRole("searchbox", { name: "Search presets" }), {
      target: { value: "ring" },
    });
    expect(screen.queryByRole("region", { name: "Filled" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ring" })).toBeInTheDocument();
  });
});
