import { describe, expect, it } from "vitest";
import {
  type DocumentProperties,
  EDITX_DOCUMENT_KIND,
  EDITX_TEMPLATE_KIND,
} from "./document-types";
import { EditxEngine } from "./editx-engine";

const templateProperties = Object.freeze({
  kind: EDITX_TEMPLATE_KIND,
  metadata: Object.freeze({
    name: "Summer card",
    description: "A seasonal greeting",
    tags: Object.freeze(["summer", "card"]),
    preview: Object.freeze({ sourceId: "catalog", assetId: "preview-1" }),
  }),
}) satisfies DocumentProperties;

describe("template document history", () => {
  it("batches document state with blocks and preserves redo on a direct no-op", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    engine.clearHistory();
    const page = engine.getActivePage()!;

    engine.beginBatch();
    engine.document.setProperties(templateProperties);
    engine.block.setName(page, "Template page");
    engine.endBatch();
    expect(engine.document.getProperties()).toEqual(templateProperties);
    expect(engine.block.getName(page)).toBe("Template page");

    engine.undo();
    expect(engine.document.getProperties().kind).toBe(EDITX_DOCUMENT_KIND);
    expect(engine.block.getName(page)).not.toBe("Template page");
    engine.document.setProperties(engine.document.getProperties());
    expect(engine.canRedo()).toBe(true);
    engine.redo();
    expect(engine.document.getProperties()).toEqual(templateProperties);
    expect(engine.block.getName(page)).toBe("Template page");
  });

  it.each([
    "metadata-only",
    "mixed",
  ] as const)("keeps redo after a net-zero %s metadata batch", async (kind) => {
    const engine = new EditxEngine();
    await engine.scene.create();
    const page = engine.getActivePage()!;
    engine.block.setName(page, "redo target");
    engine.undo();
    const before = engine.document.saveToString();
    const originalName = engine.block.getName(page);

    engine.beginBatch();
    engine.document.setProperties(templateProperties);
    if (kind === "mixed") {
      engine.block.setName(page, "temporary");
      engine.block.setName(page, originalName);
    }
    engine.document.setProperties({
      kind: EDITX_DOCUMENT_KIND,
      metadata: {},
    });
    engine.endBatch();

    expect(engine.document.saveToString()).toBe(before);
    expect(engine.canRedo()).toBe(true);
    engine.redo();
    expect(engine.block.getName(page)).toBe("redo target");
  });

  it("retains mixed patch ordering and page navigation markers for undo and redo", async () => {
    const engine = new EditxEngine();
    await engine.scene.create();
    engine.clearHistory();
    const first = engine.getActivePage()!;
    const finalProperties = {
      kind: EDITX_TEMPLATE_KIND,
      metadata: {
        ...templateProperties.metadata,
        name: "Final template",
      },
    } as const;

    engine.beginBatch();
    engine.document.setProperties(templateProperties);
    const duplicate = engine.scene.duplicatePage(first);
    engine.document.setProperties(finalProperties);
    engine.endBatch();
    expect(engine.getActivePage()).toBe(duplicate);

    engine.undo();
    expect(engine.document.getProperties().kind).toBe(EDITX_DOCUMENT_KIND);
    expect(engine.block.isValid(duplicate)).toBe(false);
    expect(engine.getActivePage()).toBe(first);

    engine.redo();
    expect(engine.document.getProperties()).toEqual(finalProperties);
    expect(engine.block.isValid(duplicate)).toBe(true);
    expect(engine.getActivePage()).toBe(duplicate);
  });
});
