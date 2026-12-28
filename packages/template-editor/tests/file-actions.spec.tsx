import { expect, test } from "@playwright/experimental-ct-react";
import { FileActionsFixture } from "./file-actions-fixture.component";

test("host save receives JSON, image export checks readiness, and import uses document validation", async ({
  mount,
  page,
}) => {
  const editor = await mount(<FileActionsFixture />);
  await expect.poll(() => page.evaluate(() => Boolean(window.__templateFileEngine))).toBe(true);
  const toolbar = editor.getByRole("toolbar", { name: "Template editor controls" });

  await toolbar.getByRole("button", { name: "Save", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => Boolean(window.__templateFileSave?.json)))
    .toBe(true);
  const saved = await page.evaluate(() => window.__templateFileSave!);
  expect(saved).toMatchObject({ kind: "editx-document-json", documentId: expect.any(String) });
  expect(JSON.parse(saved.json)).toHaveProperty("scene");

  await page.evaluate(() =>
    window.__templateFileEngine!.template.createVariable({
      key: "required-title",
      type: "text",
      required: true,
      defaultValue: null,
    }),
  );
  await toolbar.getByRole("button", { name: "Save options" }).click();
  await page.getByRole("menuitem", { name: "Export images" }).click();
  const exportDialog = page.getByRole("dialog", { name: "Export images" });
  await exportDialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(editor.getByRole("alert")).toContainText("Complete required template content");
  await expect(exportDialog).toBeVisible();
  await exportDialog.getByRole("button", { name: "Cancel" }).click();

  const json = await page.evaluate(() => window.__templateFileEngine!.document.saveToString());
  page.on("dialog", (dialog) => void dialog.accept());
  await toolbar.getByRole("button", { name: "Save options" }).click();
  await page.getByRole("menuitem", { name: "Import design" }).click();
  await editor.locator('input[type="file"]').setInputFiles({
    name: "roundtrip.editx.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await expect.poll(() => page.evaluate(() => window.__templateFileEngine!.template.listVariables().length)).toBe(1);
});
