import { describe, expect, it } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Images", description: "", tags: [], preview: null } as const;

describe("image binding physical targets", () => {
  it("rejects shared-fill conflicts on creation and legacy schema load", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
    const variableId = engine.template.createVariable({
      type: "image",
      key: "photo",
      required: false,
      defaultValue: null,
    });
    const page = engine.getActivePage()!;
    const first = engine.block.create("graphic");
    const second = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(first, fill);
    engine.block.setFill(second, fill);
    engine.block.appendChild(page, first);
    engine.block.appendChild(page, second);
    await engine.template.createImageBinding({
      variableId,
      blockId: first,
      property: "fillImageSource",
      direction: "two-way",
    });
    expect(() =>
      engine.block.setFillImageSource(second, { type: "url", url: "other.png" }),
    ).toThrowError(expect.objectContaining({ code: "BOUND_PROPERTY" }));
    expect(() =>
      engine.block.setFillImage(second, { src: "other.png", mode: "crop" }),
    ).toThrowError(expect.objectContaining({ code: "BOUND_PROPERTY" }));
    expect(engine.block.getFillImageSource(first)).toEqual({ type: "none" });
    await expect(
      engine.template.createImageBinding({
        variableId,
        blockId: second,
        property: "fillImageSource",
      }),
    ).rejects.toMatchObject({ code: "INVALID_BINDING" });

    const payload = JSON.parse(engine.document.saveToString());
    payload.schemaVersion = 7;
    const duplicate = structuredClone(payload.imageBindings[0]);
    duplicate.id = "duplicate-binding";
    duplicate.blockId = second;
    delete duplicate.direction;
    payload.imageBindings.push(duplicate);
    await expect(
      new EditxEngine().document.loadFromString(JSON.stringify(payload)),
    ).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["imageBindings", 1, "blockId"] }),
      ]),
    });
  });

  it("protects a shared fill when an earlier owner is unbound", async () => {
    const engine = new EditxEngine();
    engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
    const variableId = engine.template.createVariable({
      type: "image",
      key: "photo",
      required: false,
      defaultValue: null,
    });
    const unboundOwner = engine.block.create("graphic");
    const boundOwner = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(unboundOwner, fill);
    engine.block.setFill(boundOwner, fill);
    await engine.template.createImageBinding({
      variableId,
      blockId: boundOwner,
      property: "fillImageSource",
    });

    expect(unboundOwner).toBeLessThan(boundOwner);
    expect(() => engine.block.destroy(unboundOwner)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
    expect(engine.block.getType(unboundOwner)).toBe("graphic");
    expect(engine.block.getFill(boundOwner)).toBe(fill);
    expect(() => engine.block.destroy(fill)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
  });

  it("protects a shared fill when removing another page", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
    const firstPage = engine.getActivePage()!;
    const secondPage = engine.scene.addPage();
    const unboundOwner = engine.block.create("graphic");
    const boundOwner = engine.block.create("graphic");
    const fill = engine.block.createFill("image");
    engine.block.setFill(unboundOwner, fill);
    engine.block.setFill(boundOwner, fill);
    engine.block.appendChild(firstPage, unboundOwner);
    engine.block.appendChild(secondPage, boundOwner);
    const variableId = engine.template.createVariable({
      type: "image",
      key: "photo",
      required: false,
      defaultValue: null,
    });
    await engine.template.createImageBinding({
      variableId,
      blockId: boundOwner,
      property: "fillImageSource",
    });

    expect(() => engine.scene.removePage(firstPage)).toThrowError(
      expect.objectContaining({ code: "BOUND_PROPERTY" }),
    );
    expect(engine.scene.getPages()).toContain(firstPage);
    expect(engine.block.getFill(boundOwner)).toBe(fill);
    expect(engine.template.getImageBindingForTarget(boundOwner, "fillImageSource")).not.toBeNull();
  });
});
