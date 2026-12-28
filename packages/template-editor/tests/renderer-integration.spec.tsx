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

  await component.getByRole("button", { name: "Zoom in" }).click();
  await expect(component.getByRole("button", { name: "Reset zoom" })).not.toHaveText("100%");

  await page.evaluate(() => window.__templateEditorEngine!.editor.setZoom(2));
  await expect(component.getByRole("button", { name: "Reset zoom" })).toHaveText("200%");
  await component.update(<StrictRendererFixture width={760} />);
  await expect(component.locator(".konvajs-content")).toHaveCSS("width", "760px");
  await expect(component.getByRole("button", { name: "Reset zoom" })).toHaveText("200%");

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

  await component.getByRole("button", { name: "Fit" }).click();
  await expect(component.getByRole("button", { name: "Reset zoom" })).not.toHaveText("200%");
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
  const pages = component.getByRole("navigation", { name: "Pages" });
  const layers = component.getByRole("region", { name: "Layers" });
  await expect(pages.getByRole("button", { name: "Delete page" })).toBeDisabled();

  const { first, text } = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const first = engine.scene.getCurrentPage()!;
    engine.scene.setPageProperties(first, { name: "Cover" });
    const text = engine.block.addText(first, 100, 100, 400, 100, "Sample");
    engine.block.setName(text, "Headline");
    engine.block.deselectAll();
    return { first, text };
  });
  const layer = layers.getByRole("button", { name: "Headline" });
  await layer.click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.block.findAllSelected())).toEqual([text]);
  await page.evaluate(() => window.__templateEditorEngine!.block.deselectAll());
  await expect(layer).toHaveAttribute("aria-pressed", "false");
  await page.evaluate((id) => window.__templateEditorEngine!.block.select(id), text);
  await expect(layer).toHaveAttribute("aria-pressed", "true");

  await pages.getByRole("button", { name: "Add page" }).click();
  await expect(layer).toHaveCount(0);
  const second = await page.evaluate(() => window.__templateEditorEngine!.scene.getCurrentPage());
  expect(second).not.toBe(first);
  await pages.getByRole("button", { name: "Move page left" }).click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.scene.getPages())).toEqual([second, first]);
  await pages.getByRole("button", { name: "Delete page" }).click();
  await expect(layer).toBeVisible();
  await component.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(layer).toHaveCount(0);
  await pages.getByRole("button", { name: "Cover", exact: true }).click();
  await expect(layer).toBeVisible();
  await pages.getByRole("button", { name: "Duplicate page" }).click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.scene.getPages().length)).toBe(3);
  await expect(layer).toBeVisible();
});
