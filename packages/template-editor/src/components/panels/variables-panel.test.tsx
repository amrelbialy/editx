import { EDITX_TEMPLATE_KIND, EditxEngine, hexToColor } from "@editx/engine";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { VariablesPanel } from "./variables-panel.component";

it("searches compact rows by current value and reveals editing actions only when expanded", async () => {
  const engine = new EditxEngine();
  try {
    await engine.scene.create();
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Campaign", description: "", tags: [], preview: null },
    });
    engine.template.createVariable({
      key: "Brand accent",
      type: "color",
      required: false,
      defaultValue: hexToColor("#aa6633"),
    });
    engine.template.createVariable({
      key: "Headline",
      type: "text",
      required: false,
      defaultValue: "Hello",
    });
    const onNavigate = vi.fn();
    const ui = () => (
      <VariablesPanel engine={engine} run={(action) => action()} onNavigate={onNavigate} />
    );
    const { rerender, unmount } = render(ui());

    const search = screen.getByRole("searchbox", { name: "Search variables" });
    fireEvent.change(search, { target: { value: "AA6633" } });
    expect(screen.queryByRole("button", { name: "Edit variable: Headline" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete variable: Brand accent" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit variable: Brand accent" }));
    expect(screen.getByRole("textbox", { name: "Brand accent Current value" })).toHaveValue(
      "#aa6633",
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete variable: Brand accent" }));
    rerender(ui());
    expect(engine.template.listVariables().map(({ key }) => key)).toEqual(["Headline"]);
    expect(screen.getByText("No matching variables.")).toBeTruthy();
    unmount();
  } finally {
    engine.dispose();
  }
});
