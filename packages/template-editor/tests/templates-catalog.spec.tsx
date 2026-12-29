import { expect, test } from "@playwright/experimental-ct-react";
import { TemplatesCatalogFixture } from "./templates-catalog-fixture.component";

for (const width of [900, 240]) {
  test(`template previews scroll with compact controls at ${width}px`, async ({ mount }) => {
    const editor = await mount(<TemplatesCatalogFixture width={width} />);
    await editor.getByRole("button", { name: "Templates", exact: true }).click();
    const panel = editor.getByRole("region", { name: "Templates", exact: true });
    const social = panel.getByRole("region", { name: "Social", exact: true });
    const photos = panel.getByRole("region", { name: "Photography and travel", exact: true });
    await expect(photos).toBeVisible();
    const track = social.getByRole("region", { name: "Social templates" });
    const card = track.getByRole("button", { name: "Open Campaign", exact: true });
    await expect
      .poll(() => track.evaluate((region) => region.scrollWidth - region.clientWidth))
      .toBeGreaterThan(0);
    await expect(track).toHaveCSS("scrollbar-width", "none");
    const launch = track.getByRole("button", { name: "Open Launch" });
    await expect(launch).not.toBeInViewport();
    await social.getByRole("button", { name: "Scroll right" }).click();
    await expect(launch).toBeInViewport();
    await expect(social.getByRole("button", { name: "Scroll left" })).toBeEnabled();
    await social.getByRole("button", { name: "Scroll left" }).click();
    await expect(card).toBeInViewport();
    await expect
      .poll(() => panel.evaluate((region) => region.scrollWidth - region.clientWidth))
      .toBe(0);
    await photos.getByRole("button", { name: "More Photography and travel templates" }).click();
    const back = panel.getByRole("button", { name: "Back to Templates" });
    await expect(back).toBeFocused();
    await expect(social).toBeHidden();
    await expect(photos.getByRole("button", { name: "Open Travel" })).toBeEnabled();
    await expect
      .poll(() => panel.evaluate((region) => region.parentElement.scrollTop))
      .toBe(0);
    await back.click();
    await social.getByRole("button", { name: "More Social templates" }).click();
    await expect(social.getByRole("button", { name: "Open Launch" })).toBeVisible();
  });
}

test("template thumbnails preserve artwork and titles align when one title wraps", async ({
  mount,
}) => {
  const editor = await mount(<TemplatesCatalogFixture />);
  await editor.getByRole("button", { name: "Templates", exact: true }).click();
  const row = editor.getByRole("region", { name: "Social", exact: true });
  const shortCard = row.getByRole("button", { name: "Open Campaign", exact: true });
  const longCard = row.getByRole("button", { name: "Open Summer travel campaign" });
  await expect(shortCard).toBeEnabled();
  await expect(longCard).toBeEnabled();

  const shortThumbnail = await shortCard.locator("img").boundingBox();
  const longThumbnail = await longCard.locator("img").boundingBox();
  await expect(shortCard.locator("img")).toHaveCSS("object-fit", "contain");
  await expect(longCard.locator("img")).toHaveCSS("object-fit", "contain");
  const shortTitle = await shortCard.getByText("Campaign", { exact: true }).boundingBox();
  const longTitle = await longCard.getByText("Summer travel campaign").boundingBox();
  expect(shortThumbnail).toMatchObject({ y: longThumbnail?.y });
  expect(Math.abs((shortTitle?.y ?? 0) - (longTitle?.y ?? 0))).toBeLessThan(1);
  expect(shortTitle?.height).toBe(longTitle?.height);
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
  await panel.getByRole("button", { name: "More Social templates" }).focus();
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
