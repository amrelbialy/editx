import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("double-click edits text and the Character panel styles only the selected letter", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  const blockId = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const pageId = engine.scene.getCurrentPage()!;
    engine.block.addText(pageId, 100, 350, 600, 120, "Reference", {
      style: { fontFamily: "Georgia" },
    });
    const id = engine.block.addText(pageId, 100, 150, 600, 120, "EDITORIAL", {
      style: { fontSize: 72 },
    });
    engine.block.setTextColor(id, 4, 5, "#dc2626");
    engine.clearHistory();
    engine.block.select(id);
    return id;
  });
  await editor.getByRole("button", { name: "Open advanced inspector" }).click();
  const hit = await page.evaluate((id) => {
    const rect = window.__templateEditorEngine!.editor.getBlockScreenRect(id)!;
    const canvas = document.querySelector("[data-testid=canvas-viewport]")!.getBoundingClientRect();
    return { x: canvas.left + rect.x + 5, y: canvas.top + rect.y + rect.height / 2 };
  }, blockId);
  const input = editor.getByRole("textbox", { name: "Edit text" });
  await page.mouse.dblclick(hit.x, hit.y);
  await expect(input).toBeFocused();
  await page.keyboard.type("!");
  await expect.poll(() =>
    page.evaluate((id) => window.__templateEditorEngine!.block.getTextContent(id), blockId),
  ).toBe("!EDITORIAL");
  await page.keyboard.press("Home");
  for (let index = 0; index < 5; index++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  const inspector = editor.getByRole("region", { name: "Inspector" });
  const character = inspector.getByRole("region", { name: "Character", exact: true });
  await expect(character.getByRole("heading", { name: "Character" })).toBeVisible();
  await expect(character.getByText("Font family", { exact: true })).toBeVisible();
  await expect(character.getByText("Weight", { exact: true })).toBeVisible();
  await expect(character.getByText("Horizontal alignment", { exact: true })).toBeVisible();
  await inspector.getByRole("button", { name: "Bold", exact: true }).click();
  await expect.poll(() =>
    page.evaluate((id) =>
      window.__templateEditorEngine!.block.getTextRuns(id)
        .filter((run) => run.style.fontWeight === "bold")
        .map((run) => run.text).join(""), blockId),
  ).toBe("O");
  await expect(input).toBeVisible();

  await character.getByRole("button", { name: "Underline", exact: true }).click();
  await expect.poll(() =>
    page.evaluate((id) =>
      window.__templateEditorEngine!.block.getTextRuns(id)
        .filter((run) => run.style.textDecoration?.includes("underline"))
        .map((run) => run.text).join(""), blockId),
  ).toBe("O");

  await inspector.getByRole("button", { name: /^Open typefaces/ }).click();
  await editor
    .getByRole("region", { name: "In this file" })
    .getByRole("button", { name: "Georgia", exact: true })
    .click();
  await expect.poll(() =>
    page.evaluate((id) =>
      window.__templateEditorEngine!.block.getTextRuns(id)
        .filter((run) => run.style.fontFamily === "Georgia")
        .map((run) => run.text).join(""), blockId),
  ).toBe("O");
  await expect(input).toBeFocused();

  await input.press("End");
  await page.keyboard.type("!");
  await expect.poll(() =>
    page.evaluate((id) => window.__templateEditorEngine!.block.getTextContent(id), blockId),
  ).toBe("!EDITORIAL!");
  await page.keyboard.press("Escape");
  await expect(input).toHaveCount(0);
  await editor.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() =>
    page.evaluate((id) => window.__templateEditorEngine!.block.getTextContent(id), blockId),
  ).toBe("!EDITORIAL");

  const toolbar = editor.getByRole("region", { name: "Selection properties" });
  const stroke = inspector.getByRole("region", { name: "Stroke", exact: true });
  await toolbar.getByRole("button", { name: "Stroke", exact: true }).click();
  await expect(stroke.getByText("Text Stroke", { exact: true })).toBeVisible();
  await stroke.getByRole("button", { name: "Back" }).click();
  await inspector.getByRole("button", { name: "Stroke", exact: true }).click();
  await expect(toolbar.getByRole("button", { name: "Stroke", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await stroke.getByRole("button", { name: "Back" }).click();
  const presets = character.getByRole("button", { name: "Font size presets" });
  await presets.click();
  await page.getByRole("button", { name: "36", exact: true }).click();
  await expect(character.getByRole("spinbutton", { name: "Font size" })).toHaveValue("36");

  await page.evaluate((id) => {
    window.__templateEditorEngine!.block.setCapabilities(id, { contentReplaceable: false });
  }, blockId);
  await page.mouse.dblclick(hit.x, hit.y);
  await expect(input).toHaveCount(0);
});
