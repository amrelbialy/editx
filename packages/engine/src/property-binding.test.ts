import { describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import { FILL_SOLID_COLOR, OPACITY, STROKE_COLOR, STROKE_WIDTH, VISIBLE } from "./block";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Properties", description: "", tags: [], preview: null };
const red = { r: 1, g: 0, b: 0, a: 1 };
const blue = { r: 0, g: 0, b: 1, a: 1 };

async function setup() {
  const engine = new EditxEngine({ renderer: createMockRenderer() });
  await engine.scene.create();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const page = engine.getActivePage()!;
  const graphic = engine.block.create("graphic");
  const fill = engine.block.createFill("color");
  engine.block.setFill(graphic, fill);
  engine.block.appendChild(page, graphic);
  engine.block.setFillSolidColor(graphic, red);
  engine.block.setStrokeColor(graphic, red);
  engine.block.setStrokeWidth(graphic, 3);
  return { engine, page, graphic, fill };
}

function variable(
  engine: EditxEngine,
  type: "color" | "number" | "boolean",
  value: typeof red | number | boolean | null,
  key = type,
) {
  if (type === "color")
    return engine.template.createVariable({
      type,
      key,
      required: false,
      defaultValue: value as typeof red | null,
    });
  if (type === "number")
    return engine.template.createVariable({
      type,
      key,
      required: false,
      defaultValue: value as number | null,
    });
  return engine.template.createVariable({
    type,
    key,
    required: false,
    defaultValue: value as boolean | null,
  });
}

describe("template property bindings", () => {
  it("exposes the closed registry and applies every exact type/property pair", async () => {
    const { engine, page, graphic, fill } = await setup();
    expect(engine.template.listBindableProperties(graphic)).toEqual([
      { property: "fillColor", variableType: "color" },
      { property: "strokeColor", variableType: "color" },
      { property: "opacity", variableType: "number" },
      { property: "strokeWidth", variableType: "number" },
      { property: "visible", variableType: "boolean" },
    ]);
    const fillVariable = variable(engine, "color", blue, "fill");
    const strokeVariable = variable(engine, "color", blue, "stroke");
    const opacityVariable = variable(engine, "number", 0.4, "opacity");
    const widthVariable = variable(engine, "number", 7, "width");
    const visibleVariable = variable(engine, "boolean", false, "visible");
    engine.template.createPropertyBinding({
      variableId: fillVariable,
      blockId: graphic,
      property: "fillColor",
    });
    engine.template.createPropertyBinding({
      variableId: strokeVariable,
      blockId: graphic,
      property: "strokeColor",
    });
    engine.template.createPropertyBinding({
      variableId: opacityVariable,
      blockId: page,
      property: "opacity",
    });
    engine.template.createPropertyBinding({
      variableId: widthVariable,
      blockId: graphic,
      property: "strokeWidth",
    });
    engine.template.createPropertyBinding({
      variableId: visibleVariable,
      blockId: page,
      property: "visible",
    });
    expect(engine.block.getColor(fill, FILL_SOLID_COLOR)).toEqual(blue);
    expect(engine.block.getColor(graphic, STROKE_COLOR)).toEqual(blue);
    expect(engine.block.getFloat(page, OPACITY)).toBe(0.4);
    expect(engine.block.getFloat(graphic, STROKE_WIDTH)).toBe(7);
    expect(engine.block.getBool(page, VISIBLE)).toBe(false);
  });

  it("restores each captured authored value on null", async () => {
    const { engine, page, graphic } = await setup();
    engine.block.setOpacity(page, 0.8);
    const colorId = variable(engine, "color", blue);
    const numberId = variable(engine, "number", 0.2);
    engine.template.createPropertyBinding({
      variableId: colorId,
      blockId: graphic,
      property: "fillColor",
    });
    engine.template.createPropertyBinding({
      variableId: numberId,
      blockId: page,
      property: "opacity",
    });
    engine.template.setVariableValue(colorId, null);
    engine.template.setVariableValue(numberId, null);
    expect(engine.block.getFillSolidColor(graphic)).toEqual(red);
    expect(engine.block.getOpacity(page)).toBe(0.8);
  });

  it("updates multiple targets in one history entry and bundled event", async () => {
    const { engine, page, graphic } = await setup();
    const second = engine.block.create("graphic");
    engine.block.appendChild(page, second);
    const id = variable(engine, "number", 0.5);
    for (const blockId of [graphic, second])
      engine.template.createPropertyBinding({ variableId: id, blockId, property: "opacity" });
    engine.clearHistory();
    const events = vi.fn();
    engine.event.subscribe([], events);
    engine.template.setVariableValue(id, 0.25);
    expect(events).toHaveBeenCalledTimes(1);
    expect(new Set(events.mock.calls[0][0].map(({ block }: { block: number }) => block))).toEqual(
      new Set([graphic, second]),
    );
    engine.undo();
    expect(engine.block.getOpacity(graphic)).toBe(0.5);
    expect(engine.template.getVariable(id).currentValue).toBe(0.5);
    expect(engine.canUndo()).toBe(false);
    engine.redo();
    expect(engine.block.getOpacity(second)).toBe(0.25);
  });

  it("rejects direct writes and fill replacement while equal writes are no-ops", async () => {
    const { engine, graphic, fill } = await setup();
    const id = variable(engine, "color", blue);
    engine.template.createPropertyBinding({
      variableId: id,
      blockId: graphic,
      property: "fillColor",
    });
    engine.clearHistory();
    engine.block.setFillSolidColor(graphic, blue);
    expect(engine.canUndo()).toBe(false);
    expect(() => engine.block.setFillSolidColor(graphic, red)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
    expect(() => engine.block.changeFillKind(graphic, "gradient")).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
    expect(() => engine.block.destroy(fill)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
  });

  it("guards bound page backgrounds through scene page properties", async () => {
    const { engine, page } = await setup();
    const id = variable(engine, "color", blue);
    engine.template.createPropertyBinding({
      variableId: id,
      blockId: page,
      property: "fillColor",
    });
    engine.clearHistory();

    engine.scene.setPageProperties(page, { backgroundColor: blue });
    expect(engine.canUndo()).toBe(false);
    engine.scene.setPageProperties(page, { name: "Cover", backgroundColor: blue });
    expect(engine.scene.getPageProperties(page).name).toBe("Cover");

    engine.clearHistory();
    expect(() =>
      engine.scene.setPageProperties(page, { name: "Rejected", backgroundColor: red }),
    ).toThrowError(expect.objectContaining({ code: "BOUND_PROPERTY" }));
    expect(engine.scene.getPageProperties(page).name).toBe("Cover");
    expect(engine.canUndo()).toBe(false);
  });

  it("rejects shared physical targets and protects them through every owner", async () => {
    const { engine, page, graphic, fill } = await setup();
    const second = engine.block.create("graphic");
    engine.block.setFill(second, fill);
    engine.block.appendChild(page, second);
    const id = variable(engine, "color", blue);
    engine.template.createPropertyBinding({
      variableId: id,
      blockId: second,
      property: "fillColor",
    });
    const other = variable(engine, "color", red, "other");

    expect(() =>
      engine.template.createPropertyBinding({
        variableId: other,
        blockId: graphic,
        property: "fillColor",
      }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_BINDING" }));
    expect(() => engine.block.destroy(fill)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
    expect(() => engine.block.changeFillKind(graphic, "gradient")).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
  });

  it("validates type, ranges, target capability and all targets before mutation", async () => {
    const { engine, page, graphic } = await setup();
    const numberId = variable(engine, "number", 0.5);
    expect(() =>
      engine.template.createPropertyBinding({
        variableId: numberId,
        blockId: graphic,
        property: "fillColor",
      }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_BINDING" }));
    engine.template.createPropertyBinding({
      variableId: numberId,
      blockId: page,
      property: "opacity",
    });
    const before = engine.document.saveToString();
    expect(() => engine.template.setVariableValue(numberId, 2)).toThrowError(
      expect.objectContaining({ code: "INVALID_BINDING" }),
    );
    expect(engine.document.saveToString()).toBe(before);
    engine.block.setCapabilities(graphic, { styleEditable: false });
    const visibleId = variable(engine, "boolean", true);
    expect(() =>
      engine.template.createPropertyBinding({
        variableId: visibleId,
        blockId: graphic,
        property: "visible",
      }),
    ).toThrow();
  });
});
