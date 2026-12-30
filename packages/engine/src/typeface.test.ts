import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import { cssStringToRunStyle, runStyleToCssString } from "./block/lexical-bridge";
import { mergeAdjacentRuns } from "./block/text-run-utils";
import { EditxEngine } from "./editx-engine";
import { TypefaceAPI } from "./typeface";

const definition = {
  sourceId: "catalog",
  id: "inter",
  family: "Inter",
  faces: [{ id: "regular", weight: "400", style: "normal" }],
} as const;
const reference = { sourceId: "catalog", typefaceId: "inter", faceId: "regular" } as const;

function installFontApi() {
  const add = vi.fn();
  const remove = vi.fn();
  class MockFontFace {
    constructor(
      readonly family: string,
      readonly source: string | ArrayBuffer,
      readonly descriptors?: FontFaceDescriptors,
    ) {}
    load(): Promise<MockFontFace> {
      return Promise.resolve(this);
    }
  }
  vi.stubGlobal("FontFace", MockFontFace);
  vi.stubGlobal("document", {
    fonts: { add, delete: remove, load: vi.fn(), check: vi.fn(() => true) },
  });
  return { add, remove };
}

describe("TypefaceAPI", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("loads one exact browser face under a per-engine alias and cleans up after leases", async () => {
    const fonts = installFontApi();
    const api = new TypefaceAPI();
    api.register(definition);
    const resolver = vi.fn(() => ({ url: "https://cdn.test/inter.woff2" }));
    api.setResolver(resolver);

    const lease = await api.acquire(reference);
    expect(lease.family).toMatch(/^__editx_/);
    expect(resolver).toHaveBeenCalledOnce();
    expect(api.getState(reference)).toEqual({ status: "loaded", family: lease.family });
    expect(fonts.add).toHaveBeenCalledOnce();

    api.invalidate(reference);
    expect(fonts.remove).not.toHaveBeenCalled();
    lease.release();
    expect(fonts.remove).toHaveBeenCalledOnce();
  });

  it("supports an explicit resolver-reported fallback without a browser font API", async () => {
    const api = new TypefaceAPI();
    api.register(definition);
    api.setResolver(() => ({ fallbackFamily: "Arial" }));

    const lease = await api.acquire(reference);
    expect(lease).toMatchObject({ family: "Arial", fallback: true });
    expect(api.getState(reference)).toEqual({ status: "fallback", family: "Arial" });
    lease.release();
  });

  it("aborts and rejects stale loading races", async () => {
    installFontApi();
    let finish!: (value: { url: string }) => void;
    let signal!: AbortSignal;
    const api = new TypefaceAPI();
    api.register(definition);
    api.setResolver((_reference, nextSignal) => {
      signal = nextSignal;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    const pending = api.acquire(reference);
    await Promise.resolve();
    api.invalidate(reference);
    finish({ url: "https://cdn.test/stale.woff2" });

    expect(signal.aborted).toBe(true);
    await expect(pending).rejects.toMatchObject({ code: "DISPOSED" });
  });

  it("captures the resolver before scheduling and never calls its replacement", async () => {
    const first = vi.fn(() => ({ fallbackFamily: "Arial" }));
    const replacement = vi.fn(() => ({ fallbackFamily: "serif" }));
    const api = new TypefaceAPI();
    api.register(definition);
    api.setResolver(first);

    const pending = api.acquire(reference);
    api.setResolver(replacement);

    await expect(pending).rejects.toMatchObject({ code: "DISPOSED" });
    expect(first).toHaveBeenCalledOnce();
    expect(replacement).not.toHaveBeenCalled();
  });
});

describe("exact text font faces", () => {
  it("persists exact identity, round-trips Lexical metadata, and is undoable", async () => {
    const engine = new EditxEngine({ typefaces: [definition] });
    await engine.scene.create();
    const pageId = engine.scene.getCurrentPage()!;
    const textId = engine.block.addText(pageId, 0, 0, 200, 60, "Hello");

    engine.block.setTextFontFace(textId, 0, 5, reference);
    const run = engine.block.getTextRuns(textId)[0];
    expect(run.style).toMatchObject({
      fontFace: reference,
      fontFamily: "Inter",
      fontWeight: "400",
      fontStyle: "normal",
    });
    expect(JSON.parse(engine.document.saveToString())).not.toHaveProperty("runtimeTypefaceAliases");

    expect(cssStringToRunStyle(runStyleToCssString(run.style)).fontFace).toEqual(reference);

    engine.undo();
    expect(engine.block.getTextRuns(textId)[0].style.fontFace).toBeUndefined();
    engine.redo();
    expect(engine.block.getTextRuns(textId)[0].style.fontFace).toEqual(reference);
  });

  it("clears stale exact identity on legacy family, weight, and style edits", async () => {
    const engine = new EditxEngine({ typefaces: [definition] });
    const page = engine.block.create("page");
    const text = engine.block.addText(page, 0, 0, 200, 60, "abc");

    for (const edit of [
      () => engine.block.setTextFontFamily(text, 0, 3, "Arial"),
      () => engine.block.setTextFontWeight(text, 0, 3, "bold"),
      () => engine.block.toggleItalicText(text, 0, 3),
    ]) {
      engine.block.setTextFontFace(text, 0, 3, reference);
      edit();
      expect(engine.block.getTextRuns(text)[0].style.fontFace).toBeUndefined();
    }
  });

  it("keeps distinct exact identities separate in run equality", () => {
    const runs = mergeAdjacentRuns([
      { text: "a", style: { fontFace: reference } },
      { text: "b", style: { fontFace: { ...reference, faceId: "bold" } } },
    ]);
    expect(runs).toHaveLength(2);
  });

  it("enforces styleEditable before applying an exact face", () => {
    const engine = new EditxEngine({ typefaces: [definition] });
    const page = engine.block.create("page");
    const text = engine.block.addText(page, 0, 0, 200, 60, "abc");
    engine.block.setCapabilities(text, { styleEditable: false });

    expect(() => engine.block.setTextFontFace(text, 0, 3, reference)).toThrow();
    expect(engine.block.getTextRuns(text)[0].style.fontFace).toBeUndefined();
  });

  it("refreshes only renderer text users after a face loads", async () => {
    installFontApi();
    const renderer = createMockRenderer();
    renderer.invalidateTypeface = vi.fn();
    const engine = new EditxEngine({
      renderer,
      typefaces: [definition],
      typefaceResolver: () => ({ bytes: new Uint8Array([1]) }),
    });

    const onLoading = vi.fn();
    expect(renderer.resolveTypeface?.(reference, "Inter", onLoading)).toBe("Inter");
    expect(onLoading).toHaveBeenCalledOnce();
    expect(onLoading).toHaveBeenCalledWith("loading");
    await vi.waitFor(() => expect(engine.typeface.getState(reference).status).toBe("loaded"));
    expect(renderer.invalidateTypeface).toHaveBeenCalledWith(reference);
    renderer.resolveTypeface?.(reference, "Inter", onLoading);
    expect(onLoading).toHaveBeenCalledOnce();
  });

  it("keeps the fallback visible after a failed render lookup without immediately retrying", async () => {
    const resolver = vi.fn().mockRejectedValue(new Error("Font unavailable"));
    const engine = new EditxEngine({ typefaces: [definition], typefaceResolver: resolver });
    expect(engine.typeface.getRenderFamily(reference, "Inter")).toBe("Inter");
    await vi.waitFor(() => expect(engine.typeface.getState(reference).status).toBe("error"));

    expect(engine.typeface.getRenderFamily(reference, "Inter")).toBe("Inter");
    expect(engine.typeface.getState(reference).status).toBe("error");
    expect(resolver).toHaveBeenCalledOnce();
  });

  it("pins an explicit fallback into export snapshots before measurement", async () => {
    const renderer = createMockRenderer();
    renderer.exportPageSnapshot = vi.fn().mockResolvedValue(new Blob([], { type: "image/png" }));
    const engine = new EditxEngine({
      renderer,
      typefaces: [definition],
      typefaceResolver: () => ({ fallbackFamily: "Arial" }),
    });
    await engine.scene.create();
    const page = engine.scene.getCurrentPage()!;
    const text = engine.block.addText(page, 0, 0, 100, 40, "Hi");
    engine.block.setTextFontFace(text, 0, 2, reference);

    await engine.exportPage(page);

    const snapshot = vi.mocked(renderer.exportPageSnapshot).mock.calls[0][1];
    const exported = snapshot.blocks.get(text)!.properties["text/runs"];
    expect(exported).toMatchObject([{ style: { fontFamily: "Arial", fontFace: reference } }]);
  });

  it("fails exact exports strictly and reports scoped dependencies", async () => {
    const renderer = createMockRenderer();
    renderer.exportPageSnapshot = vi.fn().mockResolvedValue(new Blob([], { type: "image/png" }));
    const engine = new EditxEngine({ renderer, typefaces: [definition] });
    await engine.scene.create();
    const page = engine.scene.getCurrentPage()!;
    const text = engine.block.addText(page, 0, 0, 100, 40, "Hi");
    engine.block.setTextFontFace(text, 0, 2, reference);

    await expect(engine.exportPage(page)).rejects.toMatchObject({ code: "FONT_LOAD_FAILED" });
    const report = await engine.typeface.getDependencyReport({ type: "pages", pageIds: [page] });
    expect(report.dependencies).toMatchObject([{ type: "exact", reference }]);
    expect(report.missing).toHaveLength(1);
  });
});
