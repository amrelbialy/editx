// @vitest-environment happy-dom

import { expect, it } from "vitest";
import { groupMapping, readFrame, slideMapping } from "./pptx-transform";

function xml(contents: string, rotation = 0) {
  return new DOMParser().parseFromString(
    `<xfrm rot="${rotation}">${contents}</xfrm>`,
    "application/xml",
  ).documentElement;
}

it("rotates off-center children around the group center while preserving child dimensions", () => {
  const group = groupMapping(
    xml(
      `<off x="952500" y="1905000"/><ext cx="762000" cy="1143000"/>
       <chOff x="95250" y="190500"/><chExt cx="381000" cy="381000"/>`,
      5400000,
    ),
    slideMapping,
  );
  if (!group) throw new Error("Expected a group transform.");
  const child = `<off x="95250" y="190500"/><ext cx="95250" cy="190500"/>`;
  expect(readFrame(xml(child), group)).toEqual({
    frame: { x: 160, y: 200, width: 20, height: 60, rotation: 90 },
    skewed: false,
  });
  expect(readFrame(xml(child, 2700000), group).skewed).toBe(true);
});
