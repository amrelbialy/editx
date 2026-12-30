// @vitest-environment happy-dom
import type Konva from "konva";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TextRun } from "../block/block.types";
import { getTextFontFade, syncTextFontFade } from "./konva-text-font-fade";

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function makeDrawProbe() {
  const canvas = {};
  const layer = { getCanvas: () => canvas, getStage: () => ({}), batchDraw: vi.fn() };
  const node = { getLayer: () => layer } as unknown as Konva.Shape;
  return {
    sync: (
      loading: boolean,
      runs: readonly TextRun[] = [{ text: "Example", style: { fontFamily: "Arial" } }],
    ) => syncTextFontFade(node, runs, loading),
    alpha: (offscreen = false) =>
      getTextFontFade(node, { getCanvas: () => (offscreen ? {} : canvas) } as Konva.Context),
    redraw: layer.batchDraw,
  };
}

it("dims only the live canvas after the delay and fades back when loading ends", () => {
  const { sync, alpha, redraw } = makeDrawProbe();
  sync(true);
  vi.advanceTimersByTime(199);
  expect(alpha()).toBe(1);
  expect(redraw).not.toHaveBeenCalled();

  vi.advanceTimersByTime(200);
  expect(alpha()).toBe(0.75);
  expect(alpha(true)).toBe(1);

  sync(false);
  vi.advanceTimersByTime(80);
  expect(alpha()).toBeGreaterThan(0.75);
  expect(alpha()).toBeLessThan(1);
  vi.advanceTimersByTime(100);
  expect(alpha()).toBe(1);
});

it("does not redraw for a fast initial load or a reduced-motion switch", () => {
  const { sync, alpha, redraw } = makeDrawProbe();
  sync(true);
  vi.advanceTimersByTime(100);
  sync(false);
  vi.advanceTimersByTime(500);
  expect(redraw).not.toHaveBeenCalled();

  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  sync(true, [{ text: "Example", style: { fontFamily: "Inter" } }]);
  vi.advanceTimersByTime(500);
  expect(alpha()).toBe(1);
  expect(redraw).not.toHaveBeenCalled();
});

it("briefly dims cached switches without flashing when typing or changing other styles", () => {
  const { sync, alpha, redraw } = makeDrawProbe();
  sync(false);
  sync(false, [
    { text: "Exam", style: { fontFamily: "Arial", fontSize: 20 } },
    { text: "ple", style: { fontFamily: "Arial", fontSize: 24 } },
  ]);
  expect(redraw).not.toHaveBeenCalled();

  sync(false, [{ text: "Example", style: { fontFamily: "Inter" } }]);
  expect(alpha()).toBe(0.75);
  vi.advanceTimersByTime(200);
  expect(alpha()).toBe(1);

  redraw.mockClear();
  sync(false, [{ text: "Examples", style: { fontFamily: "Inter" } }]);
  vi.advanceTimersByTime(200);
  expect(redraw).not.toHaveBeenCalled();
});
