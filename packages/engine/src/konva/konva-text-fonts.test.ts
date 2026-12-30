import { expect, it } from "vitest";
import type { TextRun } from "../block/block.types";
import type { RuntimeTypefaceResolver } from "../render-adapter";
import { resolveCanvasTextFonts } from "./konva-text-fonts";

const face = { sourceId: "catalog", typefaceId: "poppins", faceId: "700-normal" };
const previous: TextRun[] = [
  { text: "ab", style: { fontFamily: "Arial" } },
  { text: "cd", style: { fontFamily: "Georgia", fontWeight: "400" } },
];
const authored: TextRun[] = [
  { text: "a", style: { fontFamily: "Arial" } },
  { text: "bc", style: { fontFace: face, fontFamily: "Poppins", fontWeight: "700", fontSize: 30 } },
  { text: "d", style: { fontFamily: "Georgia", fontWeight: "400" } },
];

it("keeps painted fonts across a changed character range until the exact face is ready", () => {
  const pending: RuntimeTypefaceResolver = (_, fallback, report) => {
    report?.("loading");
    return fallback;
  };
  const waiting = resolveCanvasTextFonts(authored, previous, pending);
  expect(waiting.loading).toBe(true);
  expect(waiting.runs).toMatchObject([
    { text: "a", style: { fontFamily: "Arial" } },
    { text: "b", style: { fontFamily: "Arial", fontSize: 30 } },
    { text: "c", style: { fontFamily: "Georgia", fontWeight: "400", fontSize: 30 } },
    { text: "d", style: { fontFamily: "Georgia" } },
  ]);
  const ready = resolveCanvasTextFonts(authored, waiting.runs, () => "Poppins-loaded");
  expect(ready.loading).toBe(false);
  expect(ready.runs[1]).toMatchObject({
    text: "bc",
    style: { fontFamily: "Poppins-loaded", fontWeight: "700", fontSize: 30 },
  });
});

it("retains the old font on failure and uses readable fallback if nothing was painted yet", () => {
  const rejected: RuntimeTypefaceResolver = (_, fallback, report) => {
    report?.("error");
    return fallback;
  };
  const failed = resolveCanvasTextFonts(authored, previous, rejected);
  expect(failed.loading).toBe(false);
  expect(failed.runs.map(({ style }) => style.fontFamily)).toEqual([
    "Arial",
    "Arial",
    "Georgia",
    "Georgia",
  ]);
  const firstPaint = resolveCanvasTextFonts(authored, [], rejected);
  expect(firstPaint.runs[1]?.style.fontFamily).toBe("Poppins");
});
