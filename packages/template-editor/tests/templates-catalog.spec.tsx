import { expect, test } from "@playwright/experimental-ct-react";
import { TemplatesCatalogFixture } from "./templates-catalog-fixture.component";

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
  await panel.getByRole("button", { name: "Social", exact: true }).focus();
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
