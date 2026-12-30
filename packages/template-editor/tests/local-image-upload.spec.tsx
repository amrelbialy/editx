import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("Images adds a local file without an upload provider", async ({ mount, page }) => {
  const editor = await mount(<StrictRendererFixture width={900} />);
  await expect(editor.locator("output")).toHaveAttribute("data-status", "ready");
  await editor.getByRole("button", { name: "Images", exact: true }).click();
  const uploads = editor.getByRole("region", { name: "Image Uploads" });
  const input = uploads.locator('input[type="file"]');
  await input.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("text"),
  });
  await expect(editor.getByRole("alert")).toHaveText("Choose an image file.");

  const fileChooser = page.waitForEvent("filechooser");
  await uploads.getByRole("button", { name: "Add File" }).click();
  await (await fileChooser).setFiles({
    name: "local.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="red"/></svg>',
    ),
  });
  await expect(editor.getByRole("alert")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const engine = window.__templateEditorEngine!;
        const [id] = engine.block.findAllSelected();
        if (id === undefined) return null;
        const source = engine.block.getImageSource(id);
        return {
          name: engine.block.getName(id),
          size: engine.block.getSize(id),
          embedded:
            source.type === "url" &&
            source.url.startsWith("data:image/svg+xml;") &&
            engine.document.saveToString().includes(source.url),
        };
      }),
    )
    .toEqual({ name: "local.svg", size: { width: 240, height: 160 }, embedded: true });

  await editor.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const engine = window.__templateEditorEngine!;
        return engine.block.getChildren(engine.scene.getCurrentPage()!);
      }),
    )
    .toEqual([]);
});
