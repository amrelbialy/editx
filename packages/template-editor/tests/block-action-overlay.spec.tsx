import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("layer actions follow the selection independently of the properties toolbar", async ({
  mount,
  page,
}) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    const id = engine.block.addText(engine.scene.getCurrentPage()!, 370, 510, 300, 90, "Title");
    engine.block.select(id);
  });

  const properties = editor.getByRole("region", { name: "Selection properties" });
  const duplicate = editor.getByRole("button", { name: "Duplicate", exact: true });
  await expect(properties.getByRole("button", { name: "Open advanced inspector" })).toBeVisible();
  await expect(properties.getByRole("button", { name: "Duplicate", exact: true })).toHaveCount(0);
  await expect(duplicate).toBeVisible();
  const originalY = (await duplicate.boundingBox())!.y;
  await page.evaluate(() => {
    const engine = window.__templateEditorEngine!;
    engine.block.setPosition(engine.block.findAllSelected()[0], 370, 650);
  });
  await expect.poll(async () => (await duplicate.boundingBox())?.y).toBeGreaterThan(originalY + 15);
  await duplicate.click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const engine = window.__templateEditorEngine!;
        return engine.block.getChildren(engine.scene.getCurrentPage()!).length;
      }),
    )
    .toBe(2);
});
