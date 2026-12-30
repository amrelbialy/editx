import { expect, test } from "@playwright/experimental-ct-react";
import { F7F8Fixture } from "./f7-f8-fixture.component";

test("document units are local and resizing is undoable", async ({ mount, page }) => {
  const component = await mount(<F7F8Fixture />);
  await component.getByRole("button", { name: "Document" }).click();

  const background = component.getByRole("button", { name: "Page background" });
  await expect(component.getByText("Page background", { exact: true })).toHaveCount(0);
  await expect(background).toHaveText("#FFFFFF");
  await background.click();
  await expect(component.getByRole("dialog", { name: "Page background" })).toContainText("Hex");
  await page.keyboard.press("Escape");

  await component.getByRole("combobox", { name: "Unit" }).click();
  await page.getByRole("option", { name: "cm" }).click();
  expect(
    await page.evaluate(() => window.__templateFeatureEngine?.canUndo()),
  ).toBe(false);

  const width = component.getByLabel("Width");
  await component.getByRole("button", { name: "Resize Page" }).click();
  await component.getByRole("button", { name: "Unlock aspect ratio" }).click();
  await width.fill("10");
  await component.getByRole("button", { name: "Apply" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.__templateFeatureEngine?.scene.getPageProperties(
            window.__templateFeatureEngine.scene.getCurrentPage()!,
          ).width,
      ),
    )
    .toBeCloseTo(96 / 2.54 * 10, 4);
  expect(await page.evaluate(() => window.__templateFeatureEngine?.canUndo())).toBe(true);
});

test("page layout switches the canvas axis without editing the document", async ({ mount, page }) => {
  const component = await mount(<F7F8Fixture />);
  await component.getByRole("button", { name: "Document" }).click();
  const before = await page.evaluate(() => {
    const engine = window.__templateFeatureEngine!;
    engine.scene.addPage();
    engine.clearHistory();
    return engine.document.saveToString();
  });
  const layout = component.getByRole("tablist", { name: "Page layout direction" });
  const settings = component.getByRole("region", { name: "Page Settings" });
  await expect(settings.getByRole("heading", { name: "Page Settings" })).toBeVisible();
  const width = await settings.getByRole("spinbutton", { name: "Width" }).boundingBox();
  const height = await settings.getByRole("spinbutton", { name: "Height" }).boundingBox();
  expect(height!.y).toBeGreaterThan(width!.y);
  await expect(component.getByText("Layout", { exact: true })).toBeVisible();
  const vertical = layout.getByRole("tab", { name: "Vertical" });
  const horizontal = layout.getByRole("tab", { name: "Horizontal" });
  const canvasAxis = () =>
    page.evaluate(() => {
      const engine = window.__templateFeatureEngine!;
      const [first, second] = engine.scene.getPages().map((id) => engine.editor.getPageViewBounds(id)!);
      return second.x > first.x ? "horizontal" : second.y > first.y ? "vertical" : "same";
    });
  await expect(vertical).toHaveAttribute("aria-selected", "true");
  await vertical.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Vertical");
  await page.keyboard.press("Escape");
  await horizontal.focus();
  await expect(page.getByRole("tooltip")).toHaveText("Horizontal");
  expect(await canvasAxis()).toBe("vertical");
  await horizontal.click();
  await expect(horizontal).toHaveAttribute("aria-selected", "true");
  expect(await canvasAxis()).toBe("horizontal");
  expect(
    await page.evaluate(() => {
      const engine = window.__templateFeatureEngine!;
      return { document: engine.document.saveToString(), canUndo: engine.canUndo() };
    }),
  ).toEqual({ document: before, canUndo: false });
  await vertical.click();
  expect(await canvasAxis()).toBe("vertical");
});

test("insert panels create one selected undoable block with stable resources", async ({
  mount,
  page,
}) => {
  const component = await mount(<F7F8Fixture />);

  await component.getByRole("button", { name: "Shapes", exact: true }).click();
  await expect(component.getByRole("button", { name: "Pentagon", exact: true })).toBeHidden();
  await expect(component.getByText("Filled", { exact: true })).toBeVisible();
  await expect(component.getByText("Outline", { exact: true })).toBeVisible();
  await component.getByRole("button", { name: "More (5)", exact: true }).first().click();
  await expect(component.getByRole("button", { name: "Pentagon", exact: true })).toBeVisible();
  await component.getByRole("searchbox", { name: "Search presets" }).fill("Hero");
  await component.getByRole("button", { name: "Hero", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const engine = window.__templateFeatureEngine;
        const id = engine?.block.findAllSelected()[0];
        return id ? engine.block.getFillImageSource(id) : null;
      }),
    )
    .toEqual({ type: "asset", sourceId: "catalog", assetId: "hero" });
  await expect
    .poll(() => page.evaluate(() => window.__templateResolvedAssets ?? []))
    .toContain("hero");
  await page.evaluate(() => window.__templateFeatureEngine?.undo());

  await component.getByRole("button", { name: "Text", exact: true }).click();
  await expect(component.getByText("Plain Text", { exact: true })).toBeVisible();
  await expect(component.getByText("Text Styles", { exact: true })).toBeVisible();
  await component.getByRole("searchbox", { name: "Search presets" }).fill("heading");
  await expect(component.getByRole("button", { name: "Body Text" })).toBeHidden();
  await component.getByRole("button", { name: "Heading", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__templateFeatureEngine?.block.findAllSelected().length),
    )
    .toBe(1);
  await page.evaluate(() => window.__templateFeatureEngine?.undo());

  await component.getByRole("button", { name: "Text", exact: true }).click();
  await component.getByRole("button", { name: "Images", exact: true }).click();
  await component.getByRole("button", { name: "Hero" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const engine = window.__templateFeatureEngine;
        const id = engine?.block.findAllSelected()[0];
        return id ? engine.block.getImageSource(id) : null;
      }),
    )
    .toEqual({ type: "asset", sourceId: "catalog", assetId: "hero" });
  await expect
    .poll(() => page.evaluate(() => window.__templateResolvedAssets ?? []))
    .toContain("hero");
  expect(await page.evaluate(() => window.__templateFeatureEngine?.canUndo())).toBe(true);

});

test("Images uses the configured upload provider when available", async ({ mount, page }) => {
  const component = await mount(<F7F8Fixture />);
  await component.getByRole("button", { name: "Images", exact: true }).click();
  const uploads = component.getByRole("region", { name: "Image Uploads" });
  const upload = uploads.locator('input[type="file"]');
  await expect(uploads.getByRole("button", { name: "Add File" })).toBeEnabled();
  await upload.setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from("sample"),
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const engine = window.__templateFeatureEngine;
        const id = engine?.block.findAllSelected()[0];
        return id ? engine.block.getImageSource(id) : null;
      }),
    )
    .toEqual({ type: "asset", sourceId: "catalog", assetId: "uploaded" });
  await expect
    .poll(() => page.evaluate(() => window.__templateResolvedAssets ?? []))
    .toContain("uploaded");

  await upload.setInputFiles({
    name: "too-large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(component.getByRole("alert")).toHaveText("Choose an image smaller than 5 MB.");
});

  test("the typeface panel formats selected text instead of inserting a layer", async ({ mount, page }) => {
    const component = await mount(<F7F8Fixture />);
    const text = component.getByRole("button", { name: "Text", exact: true });
    await text.click();
    await expect(component.getByRole("searchbox", { name: "Search typefaces" })).toHaveCount(0);
    await expect(component.getByRole("button", { name: /^Open typefaces/ })).toHaveCount(0);
    await component.getByRole("searchbox", { name: "Search presets" }).fill("Heading");
    await component.getByRole("button", { name: "Heading", exact: true }).click();
    await component.getByRole("button", { name: /^Open typefaces/ }).click();
    const catalog = component.getByRole("region", { name: "All typefaces" });
    const lastFont = catalog.getByRole("button", { name: "Font 23", exact: true });
    const nextFont = catalog.getByRole("button", { name: "Poppins", exact: true });
    await expect(lastFont).toBeVisible();
    await expect(nextFont).toHaveCount(0);
    await expect(catalog.getByRole("button", { name: "More", exact: true })).toHaveCount(0);
    await lastFont.evaluate((row) => row.scrollIntoView({ block: "start" }));
    await expect(nextFont).toBeVisible();
    const search = component.getByRole("searchbox", { name: "Search typefaces" });
    await search.fill("Verdana");
    await expect(component.getByRole("button", { name: "Verdana", exact: true })).toHaveCount(0);
    await search.fill("Inter");
    const inter = catalog.getByRole("button", { name: "Inter", exact: true });
    await inter.click();
    await expect(inter).toHaveAttribute("aria-pressed", "true");
    await expect(
      component
        .getByRole("region", { name: "In this file" })
        .getByRole("button", { name: "Inter", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const fontState = () =>
      page.evaluate(() => {
        const engine = window.__templateFeatureEngine!;
        const [id] = engine.block.findByType("text");
        return {
          count: engine.block.findByType("text").length,
          face: engine.block.getTextRuns(id)[0]?.style.fontFace ?? null,
        };
      });
    expect(await fontState()).toEqual({
      count: 1,
      face: { sourceId: "fonts", typefaceId: "inter", faceId: "regular" },
    });
    await component.getByRole("button", { name: "Undo" }).click();
    expect(await fontState()).toEqual({ count: 1, face: null });
  });
