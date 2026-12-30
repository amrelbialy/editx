import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("layer menu mirrors the block toolbar but targets its own row", async ({ mount, page }) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await editor.getByRole("button", { name: "Layers", exact: true }).click();
  const { pageId, back, front } = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const pageId = engine.scene.getCurrentPage()!;
    const back = engine.block.addText(pageId, 100, 150, 400, 100, "Back");
    const front = engine.block.addText(pageId, 100, 350, 400, 100, "Front");
    engine.block.setName(back, "Back layer");
    engine.block.select(front);
    engine.clearHistory();
    return { pageId, back, front };
  });

  const toolbar = editor.getByRole("region", { name: "Layer actions" });
  const buttons = toolbar.getByRole("button");
  await expect(buttons).toHaveCount(5);
  const labels = await buttons.evaluateAll((items) =>
    items.map((item) => item.getAttribute("aria-label")),
  );
  const options = editor.getByRole("button", { name: "Options for Back layer" });
  await options.click();
  const menu = editor.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveText(labels.map((label) => label ?? ""));
  await menu.getByRole("menuitem", { name: "Bring forward" }).click();
  const readLayerState = () =>
    page.evaluate((id) => {
      const engine = window.__templateEditorEngine!;
      return { order: engine.block.getChildren(id), selected: engine.block.findAllSelected() };
    }, pageId);
  await expect.poll(readLayerState).toEqual({ order: [front, back], selected: [front] });
  await editor.getByRole("button", { name: "Undo" }).click();
  await expect.poll(readLayerState).toEqual({ order: [back, front], selected: [front] });

  await options.click();
  await menu.getByRole("menuitem", { name: "Lock", exact: true }).click();
  await options.click();
  await expect(menu.getByRole("menuitem", { name: "Bring forward" })).toBeDisabled();
  await expect(menu.getByRole("menuitem", { name: "Duplicate" })).toBeDisabled();
  await menu.getByRole("menuitem", { name: "Unlock", exact: true }).click();
  await expect.poll(() =>
    page.evaluate((id) => window.__templateEditorEngine!.block.getEffectiveCapabilities(id).movable, back),
  ).toBe(true);
});

test("a group row offers the toolbar's Ungroup action", async ({ mount, page }) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await editor.getByRole("button", { name: "Layers", exact: true }).click();
  const { pageId, first, second } = await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const pageId = engine.scene.getCurrentPage()!;
    const first = engine.block.addText(pageId, 100, 150, 400, 100, "First");
    const second = engine.block.addText(pageId, 100, 350, 400, 100, "Second");
    const group = engine.block.group([first, second]);
    engine.block.setName(group, "Text group");
    return { pageId, first, second };
  });
  await editor.getByRole("button", { name: "Options for Text group" }).click();
  await editor.getByRole("menuitem", { name: "Ungroup" }).click();
  await expect.poll(() =>
    page.evaluate((ids) => ids.map((id) => window.__templateEditorEngine!.block.getParent(id)), [first, second]),
  ).toEqual([pageId, pageId]);
});
