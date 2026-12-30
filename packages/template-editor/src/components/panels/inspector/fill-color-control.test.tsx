import { colorToHex, EDITX_TEMPLATE_KIND, EditxEngine, hexToColor } from "@editx/engine";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { collectVariableUses } from "../variable-uses";
import { FillSection } from "./fill-section.component";

it("shows the actual gradient fill instead of offering a solid swatch or binding", async () => {
  const engine = new EditxEngine();
  try {
    await engine.scene.create();
    const [page] = engine.scene.getPages();
    const shape = engine.block.addShape(page, "rect", "gradient", 0, 0, 20, 20);
    const ui = () => (
      <FillSection
        engine={engine}
        blockId={shape}
        styleEditable
        contentReplaceable
        run={(action) => action()}
      />
    );
    const { rerender, unmount } = render(ui());
    expect(screen.getByText("Gradient", { exact: true })).toBeTruthy();
    expect(screen.queryByLabelText("Fill color")).toBeNull();
    expect(screen.queryByRole("button", { name: "Bind variable" })).toBeNull();
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Campaign", description: "", tags: [], preview: null },
    });
    engine.block.changeFillKind(shape, "color");
    rerender(ui());
    expect(screen.getByRole("button", { name: "Bind variable" })).toBeTruthy();
    unmount();
  } finally {
    engine.dispose();
  }
});

it("creates a variable from the current fill in one undo step and unlinks without reverting the color", async () => {
  const engine = new EditxEngine();
  try {
    await engine.scene.create();
    engine.document.setProperties({
      kind: EDITX_TEMPLATE_KIND,
      metadata: { name: "Campaign", description: "", tags: [], preview: null },
    });
    const first = engine.scene.getPages()[0];
    const second = engine.scene.addPage({ width: 100, height: 100 });
    const shape = engine.block.addShape(first, "rect", "color", 0, 0, 20, 20);
    const badge = engine.block.addShape(second, "rect", "color", 0, 0, 20, 20);
    engine.block.setName(shape, "Button");
    engine.block.setName(badge, "Badge");
    engine.scene.setPageProperties(second, { name: "Square" });
    const color = { ...hexToColor("#336699"), a: 0.5 };
    engine.block.setFillSolidColor(shape, color);
    engine.clearHistory();
    const ui = () => (
      <FillSection
        engine={engine}
        blockId={shape}
        styleEditable
        contentReplaceable
        run={(action) => action()}
      />
    );
    const { rerender, unmount } = render(ui());

    fireEvent.click(screen.getByRole("button", { name: "Bind variable" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Variable key" }), {
      target: { value: "Brand accent" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create from current color" }));
    const [variable] = engine.template.listVariables();
    expect(variable).toMatchObject({
      key: "Brand accent",
      defaultValue: color,
      currentValue: color,
    });
    expect(engine.block.getFillSolidColor(shape)).toEqual(color);
    engine.undo();
    expect(engine.template.listVariables()).toEqual([]);
    expect(engine.template.listPropertyBindings()).toEqual([]);
    engine.redo();

    engine.template.createPropertyBinding({
      blockId: badge,
      property: "fillColor",
      variableId: variable.id,
    });
    expect(collectVariableUses(engine).get(variable.id)).toMatchObject([
      { blockId: shape, pageId: first, label: "Page 1 · Button" },
      { blockId: badge, pageId: second, label: "Square · Badge" },
    ]);
    engine.template.setVariableValue(variable.id, hexToColor("#aa6633"));
    for (const id of [shape, badge]) {
      expect(colorToHex(engine.block.getFillSolidColor(id)!)).toBe("#aa6633");
    }
    rerender(ui());
    expect(screen.getByText("Brand accent")).toBeTruthy();
    expect(screen.queryByLabelText("Fill color")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Unlink" }));
    expect(engine.template.getPropertyBindingForTarget(shape, "fillColor")).toBeNull();
    expect(colorToHex(engine.block.getFillSolidColor(shape)!)).toBe("#aa6633");
    expect(collectVariableUses(engine).get(variable.id)).toHaveLength(1);
    unmount();
  } finally {
    engine.dispose();
  }
});
