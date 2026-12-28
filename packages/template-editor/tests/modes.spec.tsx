import { expect, test } from "@playwright/experimental-ct-react";
import { ModesFixture } from "./modes-fixture.component";

test("creator, personalization, and preview modes transition without recreating the engine", async ({
  mount,
  page,
}) => {
  const editor = await mount(<ModesFixture />);
  await expect.poll(() => page.evaluate(() => Boolean(window.__templateModeEngine))).toBe(true);

  const identity = await page.evaluate(() => {
    const engine = window.__templateModeEngine!;
    engine.scene.addPage();
    const pageId = engine.scene.getCurrentPage()!;
    const text = engine.block.addText(pageId, 20, 20, 240, 80, "Preview title");
    const image = engine.block.addImage(pageId, "", 20, 120, 200, 120, 200, 120);
    const variableId = engine.template.createVariable({
      key: "headline",
      type: "text",
      required: false,
      defaultValue: "Summer sale",
    });
    engine.template.createBinding({ variableId, blockId: text, property: "text" });
    engine.template.createImagePlaceholder({
      key: "hero",
      blockId: image,
      property: "imageSource",
      required: true,
      acceptedMedia: { mimeTypes: ["image/*"] },
      permissions: { replace: true, crop: false },
    });
    engine.block.select(text);
    window.__templateModeEngineIdentity = engine;
    return { variableId, image, text };
  });
  const toolbar = editor.getByRole("toolbar", { name: "Template editor controls" });

  await toolbar.getByRole("button", { name: "Preview", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.__templateModeEngine!.editor.isCanvasInteractionEnabled()))
    .toBe(false);
  await expect.poll(() => page.evaluate(() => window.__templateModeEngine!.block.findAllSelected())).toEqual([]);
  await expect(editor.getByRole("navigation", { name: "Editor panels" })).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);
  await expect(toolbar.getByRole("combobox", { name: "Preview page" })).toBeVisible();
  expect(
    await page.evaluate(() => window.__templateModeEngine === window.__templateModeEngineIdentity),
  ).toBe(true);

  await toolbar.getByRole("button", { name: "Personalize", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.__templateModeEngine!.editor.isCanvasInteractionEnabled()))
    .toBe(true);
  const content = editor.getByRole("textbox", { name: "headline Current value" });
  await content.fill("Winter sale");
  await content.blur();
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateModeEngine!.template.getVariable(id).currentValue, identity.variableId),
    )
    .toBe("Winter sale");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateModeEngine!.block.getTextContent(id), identity.text),
    )
    .toBe("Winter sale");
  await expect(editor.getByRole("button", { name: "Catalog photo" })).toBeVisible();
  await editor.getByRole("button", { name: "Catalog photo" }).click();
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateModeEngine!.block.getImageSource(id), identity.image),
    )
    .toMatchObject({ type: "asset", sourceId: "media", assetId: "catalog-photo" });
  await expect(editor.getByText("Template is ready.")).toBeVisible();
  await expect(editor.getByRole("button", { name: "Add variable" })).toHaveCount(0);
  await expect(editor.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);

  await toolbar.getByRole("button", { name: "Creator", exact: true }).click();
  await editor.getByRole("button", { name: "Variables", exact: true }).click();
  await expect(editor.getByRole("button", { name: "Add variable" })).toBeVisible();
  expect(
    await page.evaluate(() => window.__templateModeEngine === window.__templateModeEngineIdentity),
  ).toBe(true);
});
