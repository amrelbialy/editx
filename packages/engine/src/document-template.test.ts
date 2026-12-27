import { describe, expect, it, vi } from "vitest";
import { createMockRenderer } from "./__tests__/mocks/mock-renderer";
import {
  type DocumentProperties,
  EDITX_DOCUMENT_KIND,
  EDITX_TEMPLATE_KIND,
  EDITX_TEMPLATE_SCHEMA_VERSION,
  type EditxNativeDocument,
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

describe("template document metadata", () => {
  it("round-trips the distinct native envelope without changing the scene", async () => {
    const source = new EditxEngine();
    await source.scene.create();
    const before = JSON.parse(source.document.saveToString()) as EditxNativeDocument;
    source.document.setProperties(templateProperties);

    const json = source.document.saveToString();
    const payload = JSON.parse(json) as EditxNativeDocument;
    expect(payload).toMatchObject({
      kind: EDITX_TEMPLATE_KIND,
      schemaVersion: EDITX_TEMPLATE_SCHEMA_VERSION,
      id: before.id,
      metadata: templateProperties.metadata,
      scene: before.scene,
    });

    const target = new EditxEngine();
    await target.document.loadFromString(json);
    expect(target.document.saveToString()).toBe(json);
    expect(target.document.getProperties()).toEqual(templateProperties);
  });

  it("returns independent deeply frozen properties and clones input", () => {
    const engine = new EditxEngine();
    const input = {
      kind: EDITX_TEMPLATE_KIND,
      metadata: {
        name: "Mutable",
        description: "",
        tags: ["one"],
        preview: { sourceId: "source", assetId: "asset" },
      },
    };
    engine.document.setProperties(input);
    input.metadata.name = "changed";
    input.metadata.tags.push("two");
    input.metadata.preview.assetId = "changed";

    const first = engine.document.getProperties();
    const second = engine.document.getProperties();
    expect(first).toEqual({
      kind: EDITX_TEMPLATE_KIND,
      metadata: {
        name: "Mutable",
        description: "",
        tags: ["one"],
        preview: { sourceId: "source", assetId: "asset" },
      },
    });
    expect(first).not.toBe(second);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.metadata)).toBe(true);
    if (first.kind !== EDITX_TEMPLATE_KIND) throw new Error("Expected template");
    expect(Object.isFrozen(first.metadata.tags)).toBe(true);
    expect(Object.isFrozen(first.metadata.preview)).toBe(true);
  });

  it.each([
    [{ kind: "unknown", metadata: {} }, ["kind"]],
    [{ kind: EDITX_TEMPLATE_KIND }, ["metadata"]],
    [
      {
        kind: EDITX_TEMPLATE_KIND,
        metadata: { name: 1, description: "", tags: [], preview: null },
      },
      ["metadata", "name"],
    ],
    [
      {
        kind: EDITX_TEMPLATE_KIND,
        metadata: { name: "", description: "", tags: ["ok", 2], preview: null },
      },
      ["metadata", "tags", 1],
    ],
    [
      {
        kind: EDITX_TEMPLATE_KIND,
        metadata: {
          name: "",
          description: "",
          tags: [],
          preview: { sourceId: "", assetId: "asset" },
        },
      },
      ["metadata", "preview", "sourceId"],
    ],
  ])("validates API input before mutation at %j", (properties, path) => {
    const engine = new EditxEngine();
    const before = engine.document.saveToString();
    expect(() => engine.document.setProperties(properties as never)).toThrowError(
      expect.objectContaining({
        issues: expect.arrayContaining([expect.objectContaining({ path })]),
      }),
    );
    expect(engine.document.saveToString()).toBe(before);
    expect(engine.canUndo()).toBe(false);
  });

  it("validates template envelopes before replacement with envelope-rooted paths", async () => {
    const engine = new EditxEngine();
    const payload = JSON.parse(engine.document.saveToString());
    payload.kind = EDITX_TEMPLATE_KIND;
    payload.metadata = {
      name: "Template",
      description: "",
      tags: [],
      preview: { sourceId: "source", assetId: 3 },
    };
    await expect(engine.document.loadFromString(JSON.stringify(payload))).rejects.toMatchObject({
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ["metadata", "preview", "assetId"] }),
      ]),
    });
    expect(engine.document.getProperties().kind).toBe(EDITX_DOCUMENT_KIND);
  });

  it("emits document-only edit/undo/redo changes without rendering or block events", () => {
    const renderer = createMockRenderer();
    const engine = new EditxEngine({ renderer });
    const changes = vi.fn();
    const blocks = vi.fn();
    engine.document.onChanged(changes);
    engine.event.subscribe([], blocks);

    engine.document.setProperties(templateProperties);
    engine.undo();
    engine.redo();

    expect(changes.mock.calls.map(([event]) => event)).toEqual([
      expect.objectContaining({
        origin: "edit",
        changedBlockIds: [],
        affectedPageIds: [],
      }),
      expect.objectContaining({
        origin: "undo",
        changedBlockIds: [],
        affectedPageIds: [],
      }),
      expect.objectContaining({
        origin: "redo",
        changedBlockIds: [],
        affectedPageIds: [],
      }),
    ]);
    expect(blocks).not.toHaveBeenCalled();
    expect(renderer.syncBlock).not.toHaveBeenCalled();
    expect(renderer.removeBlock).not.toHaveBeenCalled();
    expect(renderer.renderFrame).not.toHaveBeenCalled();
  });

  it("keeps legacy scene migration on editx-document v1", async () => {
    const engine = new EditxEngine();
    await engine.document.loadFromString(
      JSON.stringify({
        version: 2,
        blocks: [],
        activeSceneId: null,
        activePageId: null,
      }),
    );
    expect(engine.document.getProperties()).toEqual({
      kind: EDITX_DOCUMENT_KIND,
      metadata: {},
    });
    expect(JSON.parse(engine.document.saveToString())).toMatchObject({
      kind: EDITX_DOCUMENT_KIND,
      schemaVersion: 1,
    });
  });
});
