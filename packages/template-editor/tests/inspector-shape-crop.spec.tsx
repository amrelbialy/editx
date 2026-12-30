import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("image-filled shapes expose crop, adjustment, and filter settings in the inspector", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  const shape = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const id = engine.block.addShape(engine.scene.getCurrentPage()!, "ellipse", "image", 60, 60, 160, 100);
    engine.block.setFillImage(id, {
      src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='100'%3E%3Crect width='160' height='100' fill='red'/%3E%3C/svg%3E",
      mode: "crop",
    });
    engine.block.select(id);
    engine.clearHistory();
    return id;
  });
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector", exact: true });
  const image = inspector.getByRole("region", { name: "Image", exact: true });
  await image.getByRole("button", { name: "Adjustments" }).click();
  const adjustments = inspector.getByRole("region", { name: "Adjustments" });
  await adjustments.getByRole("button", { name: "Back" }).click();
  await image.getByRole("button", { name: "Filters" }).click();
  await inspector.getByRole("region", { name: "Filters" }).getByRole("button", { name: "Back" }).click();
  await image.getByRole("button", { name: "Crop", exact: true }).click();
  const crop = inspector.getByRole("region", { name: "Crop", exact: true });
  await crop.getByRole("button", { name: "1:1", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.__templateEditorEngine!.editor.getImageFillCrop()))
    .toMatchObject({ width: 160, height: 160 });
  await crop.getByRole("button", { name: "Apply crop" }).click();
  await expect(image).toBeVisible();
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getSize(id), shape))
    .toEqual({ width: 160, height: 160 });
  await editor.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(() => page.evaluate((id) => window.__templateEditorEngine!.block.getSize(id), shape))
    .toEqual({ width: 160, height: 100 });
});
