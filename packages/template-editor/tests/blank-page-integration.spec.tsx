import { expect, test } from "@playwright/experimental-ct-react";
import { StrictRendererFixture } from "./renderer-integration.component";

for (const hidden of [false, true]) {
  test(`auto-fits a blank portrait page when mounted ${hidden ? "hidden" : "visible"}`, async ({
    mount,
  }) => {
    const component = await mount(<StrictRendererFixture hidden={hidden} />);
    await expect(component.locator("output")).toHaveAttribute("data-status", "ready");
    if (hidden) await component.update(<StrictRendererFixture />);

    const canvas = component.getByRole("region", { name: "Canvas" });
    const { width, height } = await canvas.evaluate(({ clientWidth, clientHeight }) => ({
      width: clientWidth,
      height: clientHeight,
    }));
    const percent = Math.round(100 * Math.min((width - 48) / 1080, (height - 48) / 1350));
    await expect(component.getByRole("button", { name: "Zoom options" })).toHaveText(`${percent}%`);
  });
}
