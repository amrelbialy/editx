import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("inspector edits and follows the active page when no layer is selected", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector" });
  const width = inspector.getByRole("spinbutton", { name: "Width" });
  const height = inspector.getByRole("spinbutton", { name: "Height" });
  const background = inspector.getByLabel("Page background");
  const undo = editor.getByRole("button", { name: "Undo" });

  await inspector.getByRole("button", { name: "Story (1080 × 1920)" }).click();
  await expect(height).toHaveValue("1920");
  await background.fill("#ff0000");
  await expect(background).toHaveValue("#ff0000");
  await undo.click();
  await expect(background).toHaveValue("#ffffff");

  await inspector.getByRole("combobox", { name: "Unit" }).click();
  await page.getByRole("option", { name: "cm" }).click();
  await expect(width).toHaveValue("28.58");
  await width.focus();
  await width.blur();
  await undo.click();
  await expect(height).toHaveValue("28.58");

  await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const id = engine.scene.addPage();
    engine.scene.resizePage(id, 960, 480);
    engine.scene.setActivePage(id);
  });
  await expect(width).toHaveValue("25.4");
  await expect(height).toHaveValue("12.7");
});

test("inspector edits transforms and template permissions through undoable commands", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector" });
  await expect(inspector.getByRole("spinbutton", { name: "Width" })).toBeVisible();

  const layer = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const pageId = engine.scene.getCurrentPage()!;
    const id = engine.block.addShape(pageId, "rect", "color", 30, 30, 160, 100);
    engine.block.select(id);
    return { id, pageId };
  });

  const x = inspector.getByRole("spinbutton", { name: "Position X" });
  const allowMove = inspector.getByRole("button", { name: "Allow move" });
  const undo = editor.getByRole("button", { name: "Undo" });

  await x.fill("48.5");
  await x.press("Tab");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getPosition(id).x, layer.id),
    )
    .toBe(48.5);
  await allowMove.click();
  await expect(allowMove).toHaveAttribute("aria-pressed", "false");
  await expect(x).toBeDisabled();

  await undo.click();
  await expect(x).toBeEnabled();
  await undo.click();
  await expect(x).toHaveValue("30");

  await page.evaluate((pageId) => {
    window.__templateEditorEngine!.block.setCapabilities(pageId, { movable: false });
  }, layer.pageId);
  await expect(inspector.getByRole("combobox", { name: "Unit" })).toBeHidden();
  await expect(allowMove).toHaveAttribute("aria-pressed", "true");
  await expect(x).toBeDisabled();
  await expect(inspector.getByText("Parent restrictions still apply", { exact: false })).toBeVisible();
});
