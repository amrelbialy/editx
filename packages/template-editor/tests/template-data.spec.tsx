import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("variables panel authors typed variables and previews validation and content", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await editor.getByRole("button", { name: "Variables" }).click();
  const panel = editor.getByRole("region", { name: "Variables" });

  await panel.getByRole("textbox", { name: "Variable key" }).fill("headline");
  await panel.getByRole("button", { name: "Add variable" }).click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.template.listVariables().length)).toBe(1);

  await panel.getByRole("switch", { name: "Required: headline" }).click();
  await expect(panel.getByText("headline: Required variable is null")).toBeVisible();
  const value = panel.getByRole("textbox", { name: "headline Current value" });
  await value.fill("Launch day");
  await value.blur();
  await expect(panel.getByText("Template is ready.")).toBeVisible();
  await expect(panel.getByText(/"headline": "Launch day"/)).toBeVisible();

  const key = panel.getByRole("textbox", { name: "Variable key" }).last();
  await key.scrollIntoViewIfNeeded();
  await key.fill("title");
  await key.blur();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.template.listVariables()[0]?.key)).toBe("title");
});

test("inspector authors whole, inline, property, image bindings and placeholder policy", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  const ids = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const parent = engine.scene.getCurrentPage()!;
    const text = engine.block.addText(parent, 10, 10, 240, 80, "Hello ");
    const shape = engine.block.addShape(parent, "rect", "color", 10, 120, 200, 100);
    const image = engine.block.addImage(parent, "", 10, 240, 200, 100, 200, 100);
    const headlineKey = "headline".repeat(8);
    const headline = engine.template.createVariable({
      key: headlineKey,
      type: "text",
      required: false,
      defaultValue: "News",
    });
    const opacity = engine.template.createVariable({
      key: "opacity",
      type: "number",
      required: false,
      defaultValue: 0.8,
    });
    const photo = engine.template.createVariable({
      key: "photo",
      type: "image",
      required: false,
      defaultValue: null,
    });
    engine.block.select(text);
    return { text, shape, image, headline, headlineKey, opacity, photo };
  });
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector" });
  const templateSettings = inspector.getByRole("button", { name: "Template settings" });
  await expect(inspector.getByRole("heading", { name: "Data binding" })).toBeHidden();
  await templateSettings.click();
  await expect(inspector.getByRole("heading", { name: "Data binding", exact: true })).toHaveCount(1);
  await expect(inspector.getByRole("heading", { name: "Editing permissions" })).toBeVisible();
  await expect(inspector.getByRole("heading", { name: "Layer properties" })).toBeVisible();

  const whole = inspector.getByRole("region", { name: "Whole-field text", exact: true });
  const wholeHelp = whole.getByRole("button", { name: "About Whole-field text" });
  await expect(page.getByRole("tooltip")).toBeHidden();
  await wholeHelp.focus();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toHaveText(
    "Replaces the entire authored text with one variable.",
  );
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
  await expect(whole.getByRole("combobox")).toHaveText("Select variable");
  await whole.getByRole("combobox").click();
  await page.getByRole("option", { name: ids.headlineKey }).click();
  await whole.getByRole("button", { name: "Bind" }).click();
  await expect.poll(() => page.evaluate((id) => window.__templateEditorEngine!.template.getBindingForBlock(id)?.variableId, ids.text)).toBe(ids.headline);
  await whole.getByRole("button", { name: "Unbind" }).click();

  const inline = inspector.getByRole("region", { name: "Inline variable references", exact: true });
  await inline.getByRole("combobox").click();
  await page.getByRole("option", { name: ids.headlineKey }).click();
  await inline.getByRole("button", { name: "Insert reference" }).click();
  await expect.poll(() => page.evaluate((id) => window.__templateEditorEngine!.template.getInlineTextBindingForBlock(id)?.source.length, ids.text)).toBe(2);
  await expect(inline.getByText(ids.headlineKey, { exact: true }).last()).toBeVisible();
  expect(await inline.evaluate((region) => region.scrollWidth - region.clientWidth)).toBeLessThanOrEqual(1);

  await page.evaluate((id) => window.__templateEditorEngine!.block.select(id), ids.shape);
  await templateSettings.click();
  const opacity = inspector.getByText("Opacity", { exact: true }).last().locator("..");
  await opacity.getByRole("combobox").click();
  await page.getByRole("option", { name: "opacity", exact: true }).click();
  await opacity.getByRole("button", { name: "Bind" }).click();
  await expect.poll(() => page.evaluate((id) => window.__templateEditorEngine!.template.listPropertyBindings().some((binding) => binding.blockId === id), ids.shape)).toBe(true);

  await page.evaluate((id) => window.__templateEditorEngine!.block.select(id), ids.image);
  await templateSettings.click();
  await inspector.getByRole("combobox", { name: "Image source binding" }).click();
  await page.getByRole("option", { name: "photo" }).click();
  await inspector.getByRole("button", { name: "Bind" }).last().click();
  await inspector.getByRole("textbox", { name: "Placeholder key" }).fill("hero");
  await inspector.getByRole("button", { name: "Image placeholder" }).click();
  await inspector.getByRole("spinbutton", { name: "Minimum width" }).fill("1200");
  await inspector.getByRole("spinbutton", { name: "Minimum width" }).blur();
  await inspector.getByRole("switch", { name: "Allow crop" }).click();
  await expect.poll(() => page.evaluate(() => window.__templateEditorEngine!.template.listImagePlaceholders()[0])).toMatchObject({
    key: "hero",
    acceptedMedia: { minPixelWidth: 1200 },
    permissions: { crop: false },
  });
});
