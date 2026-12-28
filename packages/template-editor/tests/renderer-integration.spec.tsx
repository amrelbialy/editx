import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";
import { VanillaFixture } from "./vanilla-integration.component";

test("real Konva renderer recovers from a hidden host and keeps controls synchronized", async ({
  mount,
  page,
}) => {
  const component = await mount(<StrictRendererFixture hidden />);
  await expect(component.locator("output")).toHaveAttribute("data-status", "ready");
  await expect(component.locator(".konvajs-content")).toHaveCount(1);

  await component.update(<StrictRendererFixture />);
  await expect(component.locator(".konvajs-content")).toHaveCSS("width", "640px");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>(".konvajs-content canvas");
        const zoom = window.__templateEditorEngine?.editor.getZoom() ?? 0;
        return { canvasHasPixels: (canvas?.width ?? 0) > 0, zoomIsValid: zoom > 0 };
      }),
    )
    .toEqual({ canvasHasPixels: true, zoomIsValid: true });

  const zoomMenu = component.getByRole("button", { name: "Zoom", exact: true });
  await zoomMenu.click();
  await component.getByRole("menuitem", { name: "Zoom in" }).click();
  await expect(zoomMenu).not.toHaveText("100%");

  await zoomMenu.click();
  await component.getByRole("menuitem", { name: "200%", exact: true }).click();
  await expect(zoomMenu).toHaveText("200%");
  await component.update(<StrictRendererFixture width={760} />);
  await expect(component.locator(".konvajs-content")).toHaveCSS("width", "760px");
  await expect(zoomMenu).toHaveText("200%");

  await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const pageId = engine.scene.getCurrentPage()!;
    const block = engine.block.create("graphic");
    engine.block.appendChild(pageId, block);
  });
  await expect(component.getByRole("button", { name: "Undo" })).toBeEnabled();
  await component.getByRole("button", { name: "Undo" }).click();
  await expect(component.getByRole("button", { name: "Redo" })).toBeEnabled();
  await component.getByRole("button", { name: "Redo" }).click();
  await expect(component.getByRole("button", { name: "Undo" })).toBeEnabled();

  await zoomMenu.click();
  await component.getByRole("menuitem", { name: "Fit page" }).click();
  await expect(zoomMenu).not.toHaveText("200%");
  await component.unmount();
  await expect(page.locator(".konvajs-content")).toHaveCount(0);
});

test("vanilla destroy removes the real renderer", async ({ mount }) => {
  const component = await mount(<VanillaFixture />);
  await expect(component.locator("output")).toHaveAttribute("data-status", "ready");
  await expect(component.locator(".konvajs-content canvas")).toHaveCount(2);

  await component.getByRole("button", { name: "Destroy" }).click();
  await expect(component.locator(".te-mount")).toHaveCount(0);
  await expect(component.locator(".konvajs-content")).toHaveCount(0);
});

test("page actions and layer selection follow the engine through undo and page switches", async ({
  mount,
  page,
}) => {
  const component = await mount(<StrictRendererFixture />);
  const dock = component.getByRole("navigation", { name: "Editor panels" });
  const layersToggle = dock.getByRole("button", { name: "Layers" });
  await dock.getByRole("button", { name: "Pages" }).click();
  const pages = component.getByRole("navigation", { name: "Pages" });
  await expect(pages.getByRole("button", { name: "Delete page" })).toBeDisabled();
  await layersToggle.click();
  const layers = component.getByRole("region", { name: "Layers" });

  const { first, text } = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const first = engine.scene.getCurrentPage()!;
    engine.scene.setPageProperties(first, { name: "Cover" });
    const text = engine.block.addText(first, 100, 100, 400, 100, "Sample");
    engine.block.setName(text, "Headline");
    engine.block.deselectAll();
    return { first, text };
  });
  const layer = layers.getByRole("button", { name: "Headline", exact: true });
  await layer.click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.block.findAllSelected())).toEqual([text]);
  await page.evaluate(() => window.__templateEditorEngine!.block.deselectAll());
  await expect(layer).toHaveAttribute("aria-pressed", "false");
  await page.evaluate((id) => window.__templateEditorEngine!.block.select(id), text);
  await expect(layer).toHaveAttribute("aria-pressed", "true");

  await component.getByRole("button", { name: "Add page" }).last().click();
  await expect(layer).toHaveCount(0);
  const second = await page.evaluate(() => window.__templateEditorEngine!.scene.getCurrentPage());
  expect(second).not.toBe(first);
  await dock.getByRole("button", { name: "Pages" }).click();
  await pages.getByRole("button", { name: "Move page earlier" }).last().click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.scene.getPages())).toEqual([second, first]);
  await pages.getByRole("button", { name: "Delete page" }).first().click();
  await layersToggle.click();
  await expect(layer).toBeVisible();
  await component.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(layer).toHaveCount(0);
  await dock.getByRole("button", { name: "Pages" }).click();
  await pages.getByRole("button", { name: "Cover", exact: true }).click();
  await layersToggle.click();
  await expect(layer).toBeVisible();
  await dock.getByRole("button", { name: "Pages" }).click();
  await pages
    .getByRole("listitem")
    .filter({ hasText: "Cover" })
    .getByRole("button", { name: "Duplicate page" })
    .click();
  await layersToggle.click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.scene.getPages().length)).toBe(3);
  await expect(layer).toBeVisible();
});

test("dock switches panels and reflows with the editor container", async ({ mount }) => {
  const component = await mount(<StrictRendererFixture width={640} />);
  const dock = component.getByRole("navigation", { name: "Editor panels" });
  const layers = component.getByRole("region", { name: "Layers" });
  const document = component.getByRole("region", { name: "Document" });
  await expect(dock).toHaveCSS("flex-direction", "row");
  await dock.getByRole("button", { name: "Layers" }).click();
  await expect(layers).toBeVisible();
  await component.getByRole("toolbar").getByRole("button", { name: "Document" }).click();
  await expect(layers).toHaveCount(0);
  await expect(document).toBeVisible();
  await component.update(<StrictRendererFixture width={900} />);
  await expect(dock).toHaveCSS("flex-direction", "column");
  await dock.getByRole("button", { name: "Layers" }).click();
  await expect(document).toHaveCount(0);
  await expect(layers).toBeVisible();
});

test("layer actions preserve restrictions and scoped shortcuts are undoable", async ({ mount, page }) => {
  const component = await mount(<StrictRendererFixture width={900} />);
  await component.getByRole("navigation", { name: "Editor panels" }).getByRole("button", { name: "Layers" }).click();
  const text = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const id = engine.block.addText(engine.scene.getCurrentPage()!, 100, 100, 400, 100, "Sample");
    engine.block.setName(id, "Headline");
    engine.block.setCapabilities(id, { resizable: false });
    return id;
  });
  const layers = component.getByRole("region", { name: "Layers" });
  await layers.getByRole("button", { name: "Hide Headline" }).click();
  expect(await page.evaluate((id) => window.__templateEditorEngine!.block.isVisible(id), text)).toBe(false);
  await layers.getByRole("button", { name: "Show Headline" }).click();
  await layers.getByRole("button", { name: "Lock Headline" }).click();
  await layers.getByRole("button", { name: "Options for Headline" }).click();
  const duplicate = component.getByRole("menuitem", { name: "Duplicate", exact: true });
  await expect(duplicate).toBeDisabled();
  await page.keyboard.press("Escape");
  await layers.getByRole("button", { name: "Unlock Headline" }).click();
  expect(await page.evaluate((id) => window.__templateEditorEngine!.block.getCapabilities(id), text))
    .toMatchObject({ resizable: false, movable: true, duplicatable: true });

  await layers.getByRole("button", { name: "Headline", exact: true }).click();
  const canvas = component.getByRole("region", { name: "Canvas" });
  const layerButtons = layers.getByRole("button", { name: "Headline", exact: true });
  await canvas.press("Control+d");
  await expect(layerButtons).toHaveCount(2);
  await canvas.press("Delete");
  await expect(layerButtons).toHaveCount(1);
  await canvas.press("Control+z");
  await expect(layerButtons).toHaveCount(2);
  await canvas.press("Control+Shift+z");
  await expect(layerButtons).toHaveCount(1);
});

test("contextual bar edits page properties and applies text styles through engine commands", async ({
  mount,
  page,
}) => {
  const component = await mount(<StrictRendererFixture width={900} />);
  const propertyBar = component.getByRole("region", { name: "Selection properties" });
  await expect(propertyBar).toHaveCSS("flex-wrap", "nowrap");
  const pageId = await page.evaluate(() => window.__templateEditorEngine!.scene.getCurrentPage()!);

  await propertyBar.getByRole("button", { name: "Page size" }).click();
  const pageWidth = page.getByRole("spinbutton", { name: "Page width" });
  await pageWidth.fill("1200");
  await pageWidth.press("Tab");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.scene.getPageProperties(id).width, pageId),
    )
    .toBe(1200);
  const pageBackground = propertyBar.locator('input[type="color"][aria-label="Page background"]');
  await pageBackground.fill("#ff0000");
  await pageBackground.press("Tab");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.scene.getPageProperties(id).backgroundColor, pageId),
    )
    .toMatchObject({ r: 1, g: 0, b: 0, a: 1 });

  const textId = await page.evaluate((id) => {
    const engine = window.__templateEditorEngine!;
    const text = engine.block.addText(id, 20, 20, 300, 80, "Editable");
    engine.block.select(text);
    return text;
  }, pageId);
  const bold = propertyBar.getByRole("button", { name: "Bold" });
  await expect(bold).toBeEnabled();
  await bold.click();
  await expect
    .poll(() =>
      page.evaluate(
        (id) => window.__templateEditorEngine!.block.getTextRuns(id)[0]?.style.fontWeight,
        textId,
      ),
    )
    .toBe("bold");
  const textColor = propertyBar.locator('input[type="color"][aria-label="Text color"]');
  await textColor.fill("#00ff00");
  await textColor.press("Tab");
  await expect
    .poll(() =>
      page.evaluate(
        (id) => window.__templateEditorEngine!.block.getTextRuns(id)[0]?.style.fill,
        textId,
      ),
    )
    .toBe("#00ff00");

  await page.evaluate((id) => {
    window.__templateEditorEngine!.block.setCapabilities(id, { styleEditable: false });
  }, textId);
  await expect(bold).toBeDisabled();
  await expect(propertyBar.getByText("Some properties and actions are disabled by this layer's capabilities.")).toBeVisible();
  await propertyBar.getByRole("button", { name: "Open advanced inspector" }).click();
  await expect(component.getByRole("region", { name: "Inspector" })).toBeVisible();
});

test("contextual shape controls replace geometry and edit fill and opacity", async ({
  mount,
  page,
}) => {
  const component = await mount(<StrictRendererFixture width={900} />);
  const pageId = await page.evaluate(() => window.__templateEditorEngine!.scene.getCurrentPage()!);
  const shapeId = await page.evaluate((id) => {
    const engine = window.__templateEditorEngine!;
    const shape = engine.block.addShape(id, "rect", "color", 30, 30, 160, 100);
    engine.block.select(shape);
    return shape;
  }, pageId);
  const propertyBar = component.getByRole("region", { name: "Selection properties" });
  const shapeSelect = propertyBar.getByRole("combobox", { name: "Shape" });
  await shapeSelect.click();
  await component.getByRole("option", { name: "Star" }).click();
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getKind(id), shapeId))
    .toBe("star");

  const fill = propertyBar.locator('input[type="color"][aria-label="Fill color"]');
  await fill.fill("#0000ff");
  await fill.press("Tab");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getFillSolidColor(id), shapeId),
    )
    .toMatchObject({ r: 0, g: 0, b: 1, a: 1 });

  await propertyBar.getByRole("button", { name: "Appearance" }).click();
  const imageFillUrl = page.getByRole("textbox", { name: "Shape image fill URL" });
  const sourceUrl =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12'/%3E";
  await imageFillUrl.fill(sourceUrl);
  await imageFillUrl.press("Tab");
  await expect
    .poll(() =>
      page.evaluate(
        (id) => window.__templateEditorEngine!.block.getFillImageSource(id),
        shapeId,
      ),
    )
    .toEqual({ type: "url", url: sourceUrl });

  const opacity = page.getByRole("spinbutton", { name: "Opacity" });
  await opacity.fill("50");
  await opacity.press("Tab");
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getOpacity(id), shapeId))
    .toBe(0.5);
});

test("contextual image controls replace source and adjust crop through the engine", async ({
  mount,
  page,
}) => {
  const component = await mount(<StrictRendererFixture width={900} />);
  const pageId = await page.evaluate(() => window.__templateEditorEngine!.scene.getCurrentPage()!);
  const imageId = await page.evaluate((id) => {
    const engine = window.__templateEditorEngine!;
    const image = engine.block.addImage(
      id,
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'/%3E",
      30,
      30,
      100,
      100,
      8,
      8,
    );
    engine.block.select(image);
    return image;
  }, pageId);

  const propertyBar = component.getByRole("region", { name: "Selection properties" });
  await propertyBar.getByRole("button", { name: "Image options" }).click();
  const replaceUrl = page.getByRole("textbox", { name: "Replace image URL" });
  const nextUrl =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12'/%3E";
  await replaceUrl.fill(nextUrl);
  await replaceUrl.press("Tab");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getImageSource(id), imageId),
    )
    .toEqual({ type: "url", url: nextUrl });

  const cropScale = page.getByRole("slider", { name: "Image crop scale" });
  await cropScale.focus();
  await cropScale.press("ArrowRight");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getCropScaleRatio(id), imageId),
    )
    .toBe(1.1);
});
