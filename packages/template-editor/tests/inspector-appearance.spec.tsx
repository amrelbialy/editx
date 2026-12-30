import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("inspector aligns and edits opacity, shape, fill, stroke, and shadow", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  const pageId = await page.evaluate(() => window.__templateEditorEngine!.scene.getCurrentPage()!);
  const shapeId = await page.evaluate((id) => {
    const engine = window.__templateEditorEngine!;
    const shape = engine.block.addShape(id, "rect", "color", 30, 30, 160, 100);
    engine.block.select(shape);
    return shape;
  }, pageId);
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector" });

  await inspector.getByRole("button", { name: "Align left" }).click();
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getPosition(id).x, shapeId),
    )
    .toBe(0);

  const opacity = inspector.getByRole("spinbutton", { name: "Opacity" });
  await opacity.fill("35");
  await opacity.press("Tab");
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getOpacity(id), shapeId))
    .toBe(0.35);

  const cornerRadius = inspector.getByRole("spinbutton", { name: "Corner radius" });
  await cornerRadius.fill("12");
  await cornerRadius.press("Tab");
  await expect
    .poll(() =>
      page.evaluate((id) => {
        const engine = window.__templateEditorEngine!;
        const shape = engine.block.getShape(id)!;
        return engine.block.getFloat(shape, "shape/rect/cornerRadius");
      }, shapeId),
    )
    .toBe(12);

  const fillToggle = inspector.getByRole("heading", { name: "Fill", exact: true }).locator("..").getByRole("switch", { name: "Fill" });
  await fillToggle.click();
  await expect(fillToggle).not.toBeChecked();
  await fillToggle.click();
  const fillColor = inspector.locator('input[type="color"][aria-label="Fill color"]');
  await fillColor.fill("#00ff00");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getFillSolidColor(id), shapeId),
    )
    .toMatchObject({ r: 0, g: 1, b: 0, a: 1 });

  const stroke = inspector.getByRole("heading", { name: "Stroke", exact: true }).locator("..").getByRole("switch", { name: "Stroke" });
  await stroke.click();
  const strokeWidth = inspector.getByRole("spinbutton", { name: "Stroke width" });
  await strokeWidth.fill("4.5");
  await strokeWidth.press("Tab");
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getStrokeWidth(id), shapeId))
    .toBe(4.5);

  const toolbar = editor.getByRole("region", { name: "Selection properties" });
  const strokeSettings = inspector.getByRole("region", { name: "Stroke", exact: true });
  await toolbar.getByRole("button", { name: "Stroke", exact: true }).click();
  await expect(strokeSettings.getByRole("button", { name: "Hide stroke" })).toBeVisible();
  await expect(strokeSettings.getByText("Gradient", { exact: true })).toBeVisible();
  await strokeSettings.getByRole("button", { name: "Back" }).click();
  await inspector.getByRole("button", { name: "Stroke settings" }).click();
  await expect(toolbar.getByRole("button", { name: "Stroke", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(strokeSettings.getByText("Gradient", { exact: true })).toBeVisible();
  await strokeSettings.getByRole("button", { name: "Back" }).click();

  const shadow = inspector.getByRole("heading", { name: "Shadow", exact: true }).locator("..").getByRole("switch", { name: "Shadow" });
  await shadow.click();
  const shadowBlur = inspector.getByRole("spinbutton", { name: "Shadow blur" });
  await shadowBlur.fill("14");
  await shadowBlur.press("Tab");
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getShadowBlur(id), shapeId))
    .toBe(14);

  await page.evaluate((id) => {
    window.__templateEditorEngine!.block.setCapabilities(id, { styleEditable: false });
  }, shapeId);
  await expect(inspector.getByRole("switch", { name: "Stroke" })).toBeDisabled();
  await expect(inspector.getByRole("switch", { name: "Shadow" })).toBeDisabled();
});

test("inspector exposes image crop flipping and follows style capabilities", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  const pageId = await page.evaluate(() => window.__templateEditorEngine!.scene.getCurrentPage()!);
  const imageId = await page.evaluate((id) => {
    const engine = window.__templateEditorEngine!;
    const image = engine.block.addImage(
      id,
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'/%3E",
      20,
      20,
      100,
      80,
      8,
      8,
    );
    engine.block.select(image);
    return image;
  }, pageId);
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector" });
  const flip = inspector.getByRole("button", { name: "Flip image horizontally" });
  await flip.click();
  await expect(flip).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() =>
      page.evaluate(
        (id) => window.__templateEditorEngine!.block.isCropFlippedHorizontal(id),
        imageId,
      ),
    )
    .toBe(true);
  const flipVertical = inspector.getByRole("button", { name: "Flip image vertically" });
  await flipVertical.click();
  await expect
    .poll(() =>
      page.evaluate(
        (id) => window.__templateEditorEngine!.block.isCropFlippedVertical(id),
        imageId,
      ),
    )
    .toBe(true);

  await page.evaluate((id) => {
    window.__templateEditorEngine!.block.setCapabilities(id, { styleEditable: false });
  }, imageId);
  await expect(flip).toBeDisabled();
  await expect(flipVertical).toBeDisabled();
  await expect(inspector.getByRole("spinbutton", { name: "Opacity" })).toBeDisabled();
  await expect(inspector.getByRole("button", { name: "Crop", exact: true })).toBeDisabled();
});

test("image crop shares one inspector from the toolbar and panel and applies undoably", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  const imageId = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const image = engine.block.addImage(
      engine.scene.getCurrentPage()!,
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'%3E%3Crect width='120' height='80' fill='red'/%3E%3C/svg%3E",
      20,
      20,
      120,
      80,
      120,
      80,
    );
    engine.block.select(image);
    engine.clearHistory();
    return image;
  });
  const inspector = editor.getByRole("region", { name: "Inspector", exact: true });
  const crop = inspector.getByRole("region", { name: "Crop", exact: true });
  const toolbar = editor.getByRole("region", { name: "Selection properties" });
  const readCrop = () =>
    page.evaluate((id) => {
      const engine = window.__templateEditorEngine!;
      return {
        mode: engine.editor.getEditMode(),
        size: engine.editor.getCropVisualDimensions(),
        enabled: engine.block.hasCrop(id),
      };
    }, imageId);
  const chooseSquare = async () => {
    await crop.getByRole("button", { name: "1:1", exact: true }).click();
    await expect.poll(readCrop).toMatchObject({
      mode: "Crop",
      size: { width: 80, height: 80 },
      enabled: false,
    });
  };

  await toolbar.getByRole("button", { name: "Crop", exact: true }).click();
  await expect(crop.getByRole("heading", { name: "Crop", exact: true })).toBeVisible();
  await expect.poll(() =>
    page.evaluate(() => {
      const engine = window.__templateEditorEngine!;
      const pageRect = engine.editor.getBlockScreenRect(engine.scene.getCurrentPage()!)!;
      const canvas = document.querySelector<HTMLCanvasElement>(".konvajs-content canvas")!;
      const pixelRatio = canvas.width / canvas.getBoundingClientRect().width;
      const inset = 32 * engine.editor.getZoom();
      return Array.from(canvas.getContext("2d")!.getImageData(
        Math.round((pageRect.x + inset) * pixelRatio),
        Math.round((pageRect.y + inset) * pixelRatio),
        1,
        1,
      ).data);
    }),
  ).toEqual([255, 0, 0, 255]);
  await chooseSquare();
  const cropWidth = crop.getByRole("spinbutton", { name: "Width" });
  const cropHeight = crop.getByRole("spinbutton", { name: "Height" });
  await expect(cropWidth).toHaveValue("80");
  await cropWidth.fill("60");
  await cropWidth.press("Enter");
  await expect(cropHeight).toHaveValue("60");
  await expect.poll(readCrop).toMatchObject({ size: { width: 60, height: 60 }, enabled: false });
  await crop.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect.poll(readCrop).toMatchObject({ mode: "Transform", enabled: false });

  await expect(inspector.getByRole("button", { name: "Adjustments" })).toBeVisible();
  await expect(inspector.getByRole("button", { name: "Filters" })).toBeVisible();
  await inspector.getByRole("button", { name: "Crop", exact: true }).click();
  await chooseSquare();
  await crop.getByRole("button", { name: "Apply crop" }).click();
  await expect.poll(readCrop).toMatchObject({ mode: "Transform", enabled: true });
  await editor.getByRole("button", { name: "Undo" }).click();
  await expect.poll(readCrop).toMatchObject({ enabled: false });
  await page.evaluate((id) => {
    window.__templateEditorEngine!.template.createImagePlaceholder({
      key: "locked-crop",
      blockId: id,
      property: "imageSource",
      required: false,
      acceptedMedia: { mimeTypes: ["image/*"] },
      permissions: { replace: true, crop: false },
    });
  }, imageId);
  await expect(inspector.getByRole("button", { name: "Crop", exact: true })).toBeDisabled();
  await expect(toolbar.getByRole("button", { name: "Crop", exact: true })).toHaveCount(0);
});
