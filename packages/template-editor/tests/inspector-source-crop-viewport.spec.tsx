import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("large rotated photos crop in place without zooming away from other layers", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={640} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  const rotation = 25;
  const { imageId, neighborId, zoom } = await page.evaluate(async (angle) => {
    const engine = window.__templateEditorEngine!;
    const src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'%3E%3Crect width='120' height='80' fill='red'/%3E%3C/svg%3E";
    const image = new Image();
    image.src = src;
    await image.decode();
    const pageId = engine.scene.getCurrentPage()!;
    const imageId = engine.block.addImage(pageId, src, 100, 150, 480, 320, 7200, 4800);
    const neighborId = engine.block.addImage(pageId, src, 100, 520, 300, 200, 7200, 4800);
    engine.block.setRotation(imageId, angle);
    engine.block.select(imageId);
    return { imageId, neighborId, zoom: engine.editor.getZoom() };
  }, rotation);

  const toolbar = editor.getByRole("region", { name: "Selection properties" });
  const canvas = editor.getByRole("region", { name: "Canvas" });
  const cropShortcut = toolbar.getByRole("button", { name: "Crop", exact: true });
  const aspectRatio = editor.getByRole("group", { name: "Aspect ratio presets" });
  await cropShortcut.click();
  await aspectRatio.getByRole("button", { name: "1:1", exact: true }).click();
  await editor.getByRole("tab", { name: "Resize" }).click();
  await editor.getByRole("tabpanel", { name: "Resize" })
    .getByRole("button", { name: "Portrait Post (4:5)" }).click();
  await expect(editor.getByRole("spinbutton", { name: "Width" })).toHaveValue("1080");
  await expect(editor.getByRole("spinbutton", { name: "Height" })).toHaveValue("1350");
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await cropShortcut.click();
  await expect(aspectRatio.getByRole("button", { name: "Free", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(editor.getByRole("region", { name: "Layer actions" })).toHaveCount(0);

  const centerPixel = (id: number) =>
    canvas.evaluate((element, id) => {
      const engine = window.__templateEditorEngine!;
      const rect = engine.editor.getBlockScreenRect(id);
      if (!rect) return null;
      const layer = element.querySelector("canvas")!;
      const ratio = layer.width / layer.getBoundingClientRect().width;
      return Array.from(layer.getContext("2d")!.getImageData(
        Math.round((rect.x + rect.width / 2) * ratio),
        Math.round((rect.y + rect.height / 2) * ratio),
        1,
        1,
      ).data);
    }, id);
  await expect.poll(() => centerPixel(neighborId)).toEqual([255, 0, 0, 255]);
  const frame = await canvas.evaluate((element, angle) => {
      const engine = window.__templateEditorEngine!;
      const { x, y } = element.getBoundingClientRect();
      const rect = engine.editor.getBlockScreenRect(engine.scene.getCurrentPage()!)!;
      const zoom = engine.editor.getZoom();
      const radians = (angle * Math.PI) / 180;
      const cos = Math.cos(radians);
      const sin = Math.sin(radians);
      return {
        zoom,
        handleX: x + rect.x + (100 + 480 * cos - 160 * sin) * zoom,
        handleY: y + rect.y + (150 + 480 * sin + 160 * cos) * zoom,
        dragX: 120 * cos * zoom,
        dragY: 120 * sin * zoom,
      };
    }, rotation);
  expect(frame.zoom).toBeCloseTo(zoom);

  await page.mouse.move(frame.handleX, frame.handleY);
  await page.mouse.down();
  await page.mouse.move(frame.handleX - frame.dragX, frame.handleY - frame.dragY, { steps: 6 });
  await page.mouse.up();
  await expect(canvas).toBeFocused();
  await expect(canvas).toHaveCSS("--tw-ring-offset-width", "0px");
  await expect
    .poll(() => page.evaluate(() => window.__templateEditorEngine!.editor.getCropVisualDimensions()?.width))
    .toBeCloseTo(5400, -2);
  await expect
    .poll(() => page.evaluate(() => window.__templateEditorEngine!.editor.getCropVisualDimensions()?.height))
    .toBeCloseTo(4800);
  const width = editor.getByRole("spinbutton", { name: "Width" });
  await expect.poll(async () => Number(await width.inputValue())).toBeCloseTo(5400, -2);
  await editor.getByRole("button", { name: "Apply crop" }).click();
  await expect(editor.getByRole("region", { name: "Crop", exact: true })).toBeHidden();
  await expect(editor.getByRole("region", { name: "Layer actions" })).toBeVisible();
  await expect.poll(() => centerPixel(imageId)).toEqual([255, 0, 0, 255]);
});
