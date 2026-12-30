import { EDITX_TEMPLATE_KIND, EditxEngine, hexToColor } from "@editx/engine";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ImageVariableControl } from "./image-variable-control.component";
import { PropertyVariableControl } from "./property-variable-control.component";

afterEach(cleanup);

async function createTemplate() {
  const engine = new EditxEngine();
  await engine.scene.create();
  engine.document.setProperties({
    kind: EDITX_TEMPLATE_KIND,
    metadata: { name: "Campaign", description: "", tags: [], preview: null },
  });
  return engine;
}

it.each([
  { property: "opacity", label: "Opacity", type: "number", defaultValue: 0.42 },
  { property: "visible", label: "Visible", type: "boolean", defaultValue: false },
  {
    property: "fillColor",
    label: "Fill color",
    type: "color",
    defaultValue: hexToColor("#ab3412"),
  },
] as const)("creates and applies a $type binding using the current property value", async ({
  property,
  label,
  type,
  defaultValue,
}) => {
  const engine = await createTemplate();
  try {
    const [page] = engine.scene.getPages();
    if (property === "opacity") engine.block.setOpacity(page, defaultValue);
    else if (property === "visible") engine.block.setVisible(page, defaultValue);
    else engine.scene.setPageProperties(page, { backgroundColor: defaultValue });
    const ui = () => (
      <PropertyVariableControl
        engine={engine}
        blockId={page}
        property={property}
        run={(action) => action()}
      >
        <span>Local editor</span>
      </PropertyVariableControl>
    );
    const { rerender } = render(ui());

    fireEvent.click(
      screen.getByRole("button", {
        name: property === "fillColor" ? "Bind variable" : `Bind variable: ${label}`,
      }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Variable key" }), {
      target: { value: "Shared appearance" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: type === "color" ? "Create from current color" : "Create from current value",
      }),
    );
    const [variable] = engine.template.listVariables();
    expect(variable).toMatchObject({ type, defaultValue });
    expect(engine.template.getPropertyBindingForTarget(page, property)).toMatchObject({
      variableId: variable.id,
    });
    rerender(ui());
    expect(screen.queryByText("Local editor")).toBeNull();
    expect(screen.getByText("Shared appearance")).toBeTruthy();
  } finally {
    engine.dispose();
  }
});

it("unlinks an image variable without replacing the applied source", async () => {
  const engine = await createTemplate();
  try {
    const [page] = engine.scene.getPages();
    const graphic = engine.block.addShape(page, "rect", "image", 0, 0, 40, 40);
    const source = { type: "url", url: "https://example.com/campaign.png" } as const;
    engine.block.setFillImageSource(graphic, source);
    const variableId = engine.template.createVariable({
      key: "Campaign image",
      type: "image",
      required: false,
      defaultValue: null,
    });
    await engine.template.createImageBinding({
      blockId: graphic,
      property: "fillImageSource",
      variableId,
    });
    const ui = () => (
      <ImageVariableControl
        engine={engine}
        blockId={graphic}
        property="fillImageSource"
        disabled={false}
        run={(action) => action()}
      >
        <span>Image source field</span>
      </ImageVariableControl>
    );
    const { rerender } = render(ui());

    expect(screen.getByText("Campaign image")).toBeTruthy();
    expect(screen.queryByText("Image source field")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Unlink/ }));
    rerender(ui());
    expect(screen.getByText("Image source field")).toBeTruthy();
    expect(engine.template.getImageBindingForTarget(graphic, "fillImageSource")).toBeNull();
    expect(engine.block.getFillImageSource(graphic)).toEqual(source);
  } finally {
    engine.dispose();
  }
});
