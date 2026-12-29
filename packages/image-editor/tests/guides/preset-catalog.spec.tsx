import { expect, test } from "../fixtures";
import { PresetCatalogHarness } from "./preset-catalog.harness";
const manifestUrl = "https://cdn.example.com/editx/catalog/1.0.0/manifest.json";

test.describe("Guide: preset-catalog", () => {
  test("loads one remote snapshot for gallery display and insertion", async ({ mount, page }) => {
    const thumbnailUrl = new URL("assets/remote-body.png", manifestUrl).href;
    let failThumbnail!: () => void;
    const pendingThumbnail = new Promise<void>((resolve) => {
      failThumbnail = resolve;
    });
    await page.route(thumbnailUrl, async (route) => {
      await pendingThumbnail;
      await route.fulfill({ status: 404 });
    });
    await page.route(manifestUrl, (route) =>
      route.fulfill({
        contentType: "application/json",
        json: {
          schemaVersion: 1,
          version: "1.0.0",
          text: {
            groups: [
              {
                id: "remote-text",
                label: "Remote Text",
                presets: [
                  {
                    id: "remote-body",
                    label: "Remote Body",
                    thumbnailUrl: "assets/remote-body.png",
                    blocks: [{ text: "Editable catalog content", fontSizeScale: 2 }],
                  },
                ],
              },
            ],
          },
          shapes: {
            groups: [
              {
                id: "remote-shapes",
                label: "Remote Shapes",
                presets: [
                  {
                    id: "remote-rect",
                    label: "Remote Rectangle",
                    shape: { kind: "rect", cornerRadius: 20 },
                    fill: { kind: "color", color: "#2563eb" },
                  },
                ],
              },
            ],
          },
        },
      }),
    );
    const component = await mount(<PresetCatalogHarness manifestUrl={manifestUrl} />);
    const tools = component.getByRole("toolbar", { name: "Editor tools" });
    await tools.waitFor({ timeout: 15_000 });

    const thumbnail = page.waitForResponse(thumbnailUrl);
    await tools.getByText("Text").click();
    const preset = component.getByRole("button", { name: "Remote Body", exact: true });
    try {
      await expect(preset).toBeVisible({ timeout: 10_000 });
      await expect(preset.locator("[data-thumbnail-loading]")).toBeVisible();
      await expect(preset.getByText("Remote Body")).toBeVisible();
    } finally {
      failThumbnail();
    }
    await expect(component.getByRole("button", { name: "Body Text", exact: true })).toHaveCount(0);
    expect((await thumbnail).status()).toBe(404);
    await expect(preset.locator("img, [data-thumbnail-loading]")).toHaveCount(0);
    await expect(preset.locator("[data-thumbnail-fallback]")).toBeVisible();
    await preset.click();

    const readText = () =>
      page.evaluate(() => {
        const block = window.__presetCatalogEditor?.engine.block;
        return block?.findByType("text").map((id) => block.getTextContent(id));
      });
    await expect.poll(readText).toEqual(["Editable catalog content"]);

    await component.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(readText).toEqual([]);

    await tools.getByText("Shapes").click();
    await component.getByRole("button", { name: "Remote Rectangle", exact: true }).click();
    await expect.poll(() =>
      page.evaluate(() => {
        const block = window.__presetCatalogEditor?.engine.block;
        const id = block?.findAllSelected()[0];
        const shape = block && id !== undefined ? block.getShape(id) : null;
        if (!block || shape === null) return null;
        return {
          kind: block.getKind(shape),
          cornerRadius: block.getFloat(shape, "shape/rect/cornerRadius"),
        };
      })
    )    .toEqual({ kind: "rect", cornerRadius: 20 });
  });
});
