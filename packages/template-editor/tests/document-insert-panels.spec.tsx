import { expect, test } from "@playwright/experimental-ct-react";
import { F7F8Fixture } from "./f7-f8-fixture.component";

test("document units are local and resizing is undoable", async ({ mount, page }) => {
  const component = await mount(<F7F8Fixture />);
  await component.getByRole("button", { name: "Document" }).click();

  const background = component.getByRole("button", { name: "Page background" });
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

  await page.evaluate(() => window.__templateFeatureEngine?.undo());
  await component.getByRole("button", { name: "Text", exact: true }).click();
  await component.getByRole("button", { name: "Inter" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const engine = window.__templateFeatureEngine;
        const id = engine?.block.findAllSelected()[0];
        return id ? engine.block.getTextRuns(id)[0]?.style.fontFace : null;
      }),
    )
    .toEqual({ sourceId: "fonts", typefaceId: "inter", faceId: "regular" });

  await page.evaluate(() => window.__templateFeatureEngine?.undo());
  await component.getByRole("button", { name: "Uploads", exact: true }).click();
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["sample"], "sample.png", { type: "image/png" }));
    return transfer;
  });
  await component
    .getByRole("button", { name: "Drop an image here or click to browse" })
    .dispatchEvent("drop", { dataTransfer });
  await dataTransfer.dispose();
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

  await component.getByRole("region", { name: "Uploads" }).locator('input[type="file"]').setInputFiles({
    name: "too-large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(component.getByRole("alert")).toHaveText("Choose an image smaller than 5 MB.");
});
