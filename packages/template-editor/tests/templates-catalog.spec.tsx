import { expect, test } from "@playwright/experimental-ct-react";
import { TemplatesCatalogFixture } from "./templates-catalog-fixture.component";

for (const width of [900, 240]) {
  test(`template categories fit the panel without horizontal scrolling at ${width}px`, async ({
    mount,
  }) => {
    const editor = await mount(<TemplatesCatalogFixture width={width} />);
    await editor.getByRole("button", { name: "Templates", exact: true }).click();
    const categories = editor.getByRole("navigation", { name: "Template categories" });
    const lastCategory = categories.getByRole("button", { name: "Photography and travel" });
    await expect(lastCategory).toBeEnabled();
    await expect
      .poll(() => categories.evaluate((nav) => nav.scrollWidth - nav.clientWidth))
      .toBe(0);
    await lastCategory.click();
    await expect(lastCategory).toHaveAttribute("aria-pressed", "true");
  });
}

test("template thumbnails and titles align when only one title wraps", async ({ mount }) => {
  const editor = await mount(<TemplatesCatalogFixture />);
  await editor.getByRole("button", { name: "Templates", exact: true }).click();
  const row = editor.getByRole("region", { name: "Social", exact: true });
  const shortCard = row.getByRole("button", { name: "Open Campaign", exact: true });
  const longCard = row.getByRole("button", { name: "Open Summer travel campaign" });
  await expect(shortCard).toBeEnabled();
  await expect(longCard).toBeEnabled();

  const shortThumbnail = await shortCard.locator("img").boundingBox();
  const longThumbnail = await longCard.locator("img").boundingBox();
  const shortTitle = await shortCard.getByText("Campaign", { exact: true }).boundingBox();
  const longTitle = await longCard.getByText("Summer travel campaign").boundingBox();
  expect(shortThumbnail).toMatchObject({ y: longThumbnail?.y });
  expect(shortTitle).toMatchObject({ y: longTitle?.y, height: longTitle?.height });
});

test("opens a multi-page catalog design with the keyboard after confirming replacement", async ({
  mount,
  page,
}) => {
  const editor = await mount(<TemplatesCatalogFixture />);
  const dock = editor.getByRole("button", { name: "Templates", exact: true });
  await expect(dock).toBeEnabled();
  await editor.getByRole("button", { name: "Add page", exact: true }).click();
  await expect(editor.getByRole("button", { name: "Undo" })).toBeEnabled();

  await dock.focus();
  await page.keyboard.press("Enter");
  const panel = editor.getByRole("complementary", { name: "Templates" });
  const card = panel.getByRole("button", { name: "Open Campaign" });
  await expect(card).toBeEnabled();
  await panel.getByRole("button", { name: "Photography and travel" }).focus();
  await page.keyboard.press("Tab");
  await expect(card).toBeFocused();

  page.once("dialog", (dialog) => void dialog.dismiss());
  await page.keyboard.press("Enter");
  await expect(card).toBeEnabled();
  await expect(editor.getByRole("button", { name: "Undo" })).toBeEnabled();

  page.once("dialog", (dialog) => void dialog.accept());
  await card.press("Space");
  await expect(panel).toBeHidden();
  await expect(dock).toBeFocused();
  await expect(editor.getByRole("button", { name: "Undo" })).toBeDisabled();

  await editor.getByRole("button", { name: "Preview", exact: true }).click();
  const pageSelect = editor.getByRole("combobox", { name: "Preview page" });
  await pageSelect.click();
  await expect(page.getByRole("option")).toHaveText([
    "Campaign cover",
    "Campaign offer",
    "Campaign details",
  ]);
  await page.getByRole("option", { name: "Campaign details" }).click();
  await expect(pageSelect).toHaveText("Campaign details");
});
