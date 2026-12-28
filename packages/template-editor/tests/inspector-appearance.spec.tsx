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

  const fillToggle = inspector.getByRole("button", { name: "Fill" });
  await fillToggle.click();
  await expect(fillToggle).toHaveAttribute("aria-pressed", "false");
  await fillToggle.click();
  const fillColor = inspector.locator('input[type="color"][aria-label="Fill color"]');
  await fillColor.fill("#00ff00");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getFillSolidColor(id), shapeId),
    )
    .toMatchObject({ r: 0, g: 1, b: 0, a: 1 });

  const stroke = inspector.getByRole("switch", { name: "Stroke" });
  await stroke.click();
  const strokeWidth = inspector.getByRole("spinbutton", { name: "Stroke width" });
  await strokeWidth.fill("4.5");
  await strokeWidth.press("Tab");
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getStrokeWidth(id), shapeId))
    .toBe(4.5);

  const shadow = inspector.getByRole("switch", { name: "Shadow" });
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
});
