import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("inspector heading follows the selection and supports undoable renames", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    engine.block.select(engine.scene.getCurrentPage()!);
  });
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const header = editor.getByRole("complementary", { name: "Inspector" }).locator("header");
  const heading = header.getByRole("heading");
  const undo = editor.getByRole("button", { name: "Undo" });

  await expect(heading).toHaveText("Page 1");
  await header.getByRole("button", { name: "Rename page" }).click();
  const pageName = header.getByRole("textbox", { name: "Page name" });
  await pageName.fill("Back cover");
  await pageName.press("Enter");
  await expect(heading).toHaveText("Back cover");
  await undo.click();
  await expect(heading).toHaveText("Page 1");

  await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const id = engine.block.addText(engine.scene.getCurrentPage()!, 20, 20, 300, 80, "Sample");
    engine.block.setName(id, "Headline");
    engine.block.select(id);
  });
  await expect(heading).toHaveText("Headline");
  await header.getByRole("button", { name: "Rename layer" }).click();
  const layerName = header.getByRole("textbox", { name: "Layer name" });
  await layerName.fill("Subtitle");
  await layerName.press("Enter");
  await expect(heading).toHaveText("Subtitle");
  await undo.click();
  await expect(heading).toHaveText("Headline");
});

test("inspector edits and follows the active page when no layer is selected", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    engine.block.select(engine.scene.getCurrentPage()!);
  });
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector" });
  const width = inspector.getByRole("spinbutton", { name: "Width" });
  const height = inspector.getByRole("spinbutton", { name: "Height" });
  const background = inspector.getByRole("button", { name: "Page background" });
  const undo = editor.getByRole("button", { name: "Undo" });

  await expect(width).toHaveAttribute("readonly", "");
  await inspector.getByRole("button", { name: "Resize Page" }).click();
  await inspector.getByRole("button", { name: /Portrait Post/ }).click();
  await expect(height).toHaveValue("1350");
  await inspector.getByRole("button", { name: "Back" }).click();
  await expect(height).toHaveValue("1350");
  await expect(background).toHaveText("#FFFFFF");
  await background.click();
  const picker = editor.getByRole("dialog", { name: "Page background" });
  await picker.locator('input[type="text"]').fill("FF0000");
  await expect(background).toHaveText("#FF0000");
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await undo.click();
  await expect(background).toHaveText("#FFFFFF");

  await inspector.getByRole("combobox", { name: "Unit" }).click();
  await page.getByRole("option", { name: "cm" }).click();
  await expect(width).toHaveValue("28.58");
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
  const layer = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const pageId = engine.scene.getCurrentPage()!;
    const id = engine.block.addShape(pageId, "rect", "color", 30, 30, 160, 100);
    engine.block.select(id);
    return { id, pageId };
  });
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const inspector = editor.getByRole("region", { name: "Inspector" });
  const positionAndSize = inspector.getByRole("button", { name: "Position & Size" });
  const back = inspector.getByRole("button", { name: "Back" });
  const x = inspector.getByRole("spinbutton", { name: "Position X" });
  const allowMove = inspector.getByRole("button", { name: "Allow move" });
  const undo = editor.getByRole("button", { name: "Undo" });

  await positionAndSize.click();
  await x.fill("48.5");
  await x.press("Tab");
  await expect
    .poll(() =>
      page.evaluate((id) => window.__templateEditorEngine!.block.getPosition(id).x, layer.id),
    )
    .toBe(48.5);
  await back.click();
  await allowMove.click();
  await expect(allowMove).toHaveAttribute("aria-pressed", "false");
  await positionAndSize.click();
  await expect(x).toBeDisabled();

  await undo.click();
  await expect(x).toBeEnabled();
  await undo.click();
  await expect(x).toHaveValue("30");

  await page.evaluate((pageId) => {
    window.__templateEditorEngine!.block.setCapabilities(pageId, { movable: false });
  }, layer.pageId);
  await expect(x).toBeDisabled();
  await back.click();
  await expect(inspector.getByRole("combobox", { name: "Unit" })).toBeHidden();
  await expect(allowMove).toHaveAttribute("aria-pressed", "true");
  await expect(inspector.getByText("Parent restrictions still apply", { exact: false })).toBeVisible();
});