import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

test("the canvas scrolls through numbered pages and the Pages panel jumps to them", async ({
  mount,
  page,
}) => {
  const component = await mount(<StrictRendererFixture />);
  const canvas = component.getByTestId("canvas-viewport");
  const labels = component.getByRole("paragraph");
  const first = labels.filter({ hasText: /^Page 1$/ });
  const second = labels.filter({ hasText: /^Page 2$/ });
  await expect(first).toBeInViewport();

  await component.getByRole("button", { name: "Add page" }).click();
  await expect(second).toBeInViewport();
  await expect(first).not.toBeInViewport();
  await canvas.hover();
  await page.mouse.wheel(0, -1200);
  await expect(first).toBeInViewport();
  await page.mouse.wheel(0, 1200);
  await expect(first).not.toBeInViewport();
  await expect(second).toBeInViewport();

  await component.getByRole("button", { name: "Pages", exact: true }).click();
  await expect(
    component
      .getByRole("complementary", { name: "Pages" })
      .locator("header")
      .getByRole("button", { name: "Add page" }),
  ).toBeVisible();
  const pages = component.getByRole("navigation", { name: "Pages" });
  await pages.getByRole("button", { name: "Page 1", exact: true }).click();
  await expect(first).toBeInViewport();
  await pages.getByRole("button", { name: "Page 2", exact: true }).click();
  await expect(second).toBeInViewport();
  await expect(first).not.toBeInViewport();
});
