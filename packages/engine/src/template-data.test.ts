import { beforeEach, describe, expect, it, vi } from "vitest";
import { TEXT_RUNS } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";
import { probeImageUrl } from "./image-dependency-probe";

vi.mock("./image-dependency-probe", () => ({
  probeImageUrl: vi.fn(() => Promise.resolve()),
}));

const metadata = { name: "Data", description: "", tags: [], preview: null };

beforeEach(() => {
  vi.mocked(probeImageUrl).mockReset().mockResolvedValue();
});

async function template() {
  const engine = new EditxEngine({
    imageAssetResolver: ({ assetId }) => ({ url: `blob:${assetId}` }),
  });
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  return engine;
}

function textVariable(engine: EditxEngine, key: string, value: string | null = null) {
  return engine.template.createVariable({
    type: "text",
    key,
    required: true,
    defaultValue: value,
  });
}

describe("TemplateAPI applyData", () => {
  it("applies all binding kinds atomically and replays one net variable event", async () => {
    const engine = await template();
    const page = engine.getActivePage()!;
    const headlineId = textVariable(engine, "headline", "old");
    const nameId = textVariable(engine, "name", "before");
    const opacityId = engine.template.createVariable({
      type: "number",
      key: "opacity",
      required: true,
      defaultValue: 0.3,
    });
    const imageId = engine.template.createVariable({
      type: "image",
      key: "photo",
      required: true,
      defaultValue: null,
    });
    const headline = engine.block.create("text");
    engine.block.setProperty(headline, TEXT_RUNS, [{ text: "authored", style: {} }]);
    engine.block.appendChild(page, headline);
    engine.template.createBinding({ variableId: headlineId, blockId: headline, property: "text" });
    const inline = engine.block.create("text");
    engine.block.appendChild(page, inline);
    engine.template.createInlineTextBinding({
      blockId: inline,
      property: "text",
      source: [
        { kind: "literal", text: "Hi ", style: {} },
        { kind: "variable", variableId: nameId, stylePattern: [{ weight: 1, style: {} }] },
      ],
    });
    const graphic = engine.block.create("graphic");
    engine.block.appendChild(page, graphic);
    engine.template.createPropertyBinding({
      variableId: opacityId,
      blockId: graphic,
      property: "opacity",
    });
    const image = engine.block.create("image");
    engine.block.setImageSource(image, { type: "url", url: "fallback.png" });
    engine.block.appendChild(page, image);
    await engine.template.createImageBinding({
      variableId: imageId,
      blockId: image,
      property: "imageSource",
    });
    engine.clearHistory();
    const events = vi.fn();
    engine.event.subscribeVariableChanges(events);

    const applied = await engine.template.applyData(
      {
        headline: "new",
        name: "Ada",
        opacity: 0.7,
        photo: { sourceId: "catalog", assetId: "one" },
      },
      { mode: "complete" },
    );

    expect(applied).toMatchObject({ applied: true, success: true, errors: [] });
    expect(engine.block.getTextContent(headline)).toBe("new");
    expect(engine.block.getTextContent(inline)).toBe("Hi Ada");
    expect(engine.block.getOpacity(graphic)).toBe(0.7);
    expect(engine.block.getImageSource(image)).toMatchObject({ type: "asset", assetId: "one" });
    expect(events).toHaveBeenCalledOnce();
    expect(events.mock.calls[0][0]).toMatchObject({
      origin: "edit",
      source: "apply-data",
      changes: expect.arrayContaining([
        expect.objectContaining({ key: "headline", before: "old", after: "new" }),
        expect.objectContaining({ key: "photo", before: null }),
      ]),
    });

    engine.undo();
    expect(engine.block.getTextContent(headline)).toBe("old");
    expect(engine.block.getTextContent(inline)).toBe("Hi before");
    expect(engine.block.getOpacity(graphic)).toBe(0.3);
    expect(engine.block.getImageSource(image)).toEqual({ type: "url", url: "fallback.png" });
    expect(events.mock.calls[1][0]).toMatchObject({ origin: "undo", source: "apply-data" });
    expect(engine.canUndo()).toBe(false);
  });

  it("aggregates record errors without mutation and checks prospective completeness", async () => {
    const engine = await template();
    textVariable(engine, "required");
    engine.template.createVariable({
      type: "number",
      key: "count",
      required: false,
      defaultValue: 1,
    });
    engine.clearHistory();
    const before = engine.document.saveToString();

    const result = await engine.template.applyData(
      { unknown: "x", count: Number.NaN, required: undefined },
      { mode: "complete" },
    );

    expect(result.applied).toBe(false);
    expect(result.errors.map(({ code }) => code)).toEqual(
      expect.arrayContaining(["UNKNOWN_KEY", "INVALID_VALUE", "UNDEFINED_VALUE", "REQUIRED_VALUE"]),
    );
    expect(engine.document.saveToString()).toBe(before);
    expect(engine.canUndo()).toBe(false);
  });

  it("rejects locked binding targets before writing any part of the record", async () => {
    const engine = await template();
    const title = textVariable(engine, "title", "original");
    const free = textVariable(engine, "free", "original");
    const opacity = engine.template.createVariable({
      type: "number",
      key: "opacity",
      required: false,
      defaultValue: 0.5,
    });
    const text = engine.block.create("text");
    const graphic = engine.block.create("graphic");
    engine.template.createBinding({ variableId: title, blockId: text, property: "text" });
    engine.template.createPropertyBinding({
      variableId: opacity,
      blockId: graphic,
      property: "opacity",
    });
    engine.block.setCapabilities(text, { textEditable: false });
    engine.block.setCapabilities(graphic, { styleEditable: false });
    engine.clearHistory();

    const result = await engine.template.applyData({ title: "new", opacity: 0.9, free: "new" });
    expect(result.errors).toMatchObject([
      { key: "title", code: "INVALID_TARGET" },
      { key: "opacity", code: "INVALID_TARGET" },
    ]);
    expect(engine.template.getVariable(free).currentValue).toBe("original");
    expect(engine.block.getTextContent(text)).toBe("original");
    expect(engine.block.getOpacity(graphic)).toBe(0.5);
    expect(engine.canUndo()).toBe(false);
  });

  it("probes distinct changed images concurrently before mutation", async () => {
    const engine = await template();
    const ids = ["first", "second"].map((key) =>
      engine.template.createVariable({
        type: "image",
        key,
        required: false,
        defaultValue: null,
      }),
    );
    for (const [index, variableId] of ids.entries()) {
      const image = engine.block.create("image");
      engine.block.setImageSource(image, { type: "url", url: `${index}.png` });
      await engine.template.createImageBinding({
        variableId,
        blockId: image,
        property: "imageSource",
      });
    }
    const releases: (() => void)[] = [];
    vi.mocked(probeImageUrl).mockImplementation(
      () => new Promise<void>((resolve) => releases.push(resolve)),
    );
    const applying = engine.template.applyData({
      first: { sourceId: "catalog", assetId: "a" },
      second: { sourceId: "catalog", assetId: "b" },
    });
    await vi.waitFor(() => expect(probeImageUrl).toHaveBeenCalledTimes(2));
    expect(engine.template.getVariable(ids[0]).currentValue).toBeNull();
    for (const resolve of releases) resolve();
    await expect(applying).resolves.toMatchObject({ applied: true });
  });

  it("reports required property locations while preserving falsey values", async () => {
    const engine = await template();
    const visible = engine.template.createVariable({
      type: "boolean",
      key: "visible",
      required: true,
      defaultValue: null,
    });
    const graphic = engine.block.create("graphic");
    engine.template.createPropertyBinding({
      variableId: visible,
      blockId: graphic,
      property: "visible",
    });
    expect(engine.template.getPreflightReport()).toMatchObject({
      ready: false,
      unresolvedRequiredVariables: [
        { locations: [{ kind: "property-binding", blockId: graphic, property: "visible" }] },
      ],
    });
    await engine.template.applyData({ visible: false });
    expect(engine.template.getPreflightReport()).toMatchObject({ ready: true, errors: [] });
  });
});
