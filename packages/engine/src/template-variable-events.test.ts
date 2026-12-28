import { describe, expect, it, vi } from "vitest";
import { EDITX_TEMPLATE_KIND } from "./document-types";
import { EditxEngine } from "./editx-engine";

const metadata = { name: "Events", description: "", tags: [], preview: null };

function setup() {
  const engine = new EditxEngine();
  engine.document.setProperties({ kind: EDITX_TEMPLATE_KIND, metadata });
  const first = engine.template.createVariable({
    type: "text",
    key: "first",
    required: false,
    defaultValue: "a",
  });
  const second = engine.template.createVariable({
    type: "text",
    key: "second",
    required: false,
    defaultValue: "b",
  });
  return { engine, first, second };
}

describe("template variable events", () => {
  it("allocates a transaction ID for a variable-only subscription", () => {
    const { engine, first } = setup();
    const variables = vi.fn();
    const documents = vi.fn();
    engine.event.subscribeVariableChanges(variables);
    engine.template.setVariableValue(first, "variable subscriber only");
    const previousId = variables.mock.calls[0][0].transactionId;

    engine.document.onChanged(documents);
    engine.template.setVariableValue(first, "both subscribers");
    expect(variables.mock.calls[1][0].transactionId).toBe(previousId + 1);
    expect(documents.mock.calls[0][0].transactionId).toBe(previousId + 1);
  });

  it("publishes settled variable changes even when a document observer throws", () => {
    const { engine, first } = setup();
    const variables = vi.fn();
    const failure = new Error("observer failed");
    const documents = vi.fn(() => {
      throw failure;
    });
    engine.document.onChanged(documents);
    engine.event.subscribeVariableChanges(variables);

    expect(() => engine.template.setVariableValue(first, "settled")).toThrow(failure);
    expect(variables).toHaveBeenCalledOnce();
    expect(variables.mock.calls[0][0]).toMatchObject({
      transactionId: documents.mock.calls[0][0].transactionId,
      changes: [{ before: "a", after: "settled" }],
    });
    expect(engine.template.getVariable(first).currentValue).toBe("settled");
  });

  it("shares document transaction IDs and attributes direct and mixed settled edits", async () => {
    const { engine, first } = setup();
    const variables = vi.fn();
    const documents = vi.fn();
    engine.event.subscribeVariableChanges(variables);
    engine.document.onChanged(documents);

    engine.template.setVariableValue(first, "direct");
    expect(variables.mock.calls[0][0]).toMatchObject({
      transactionId: documents.mock.calls[0][0].transactionId,
      source: "direct",
      changes: [{ key: "first", before: "a", after: "direct" }],
    });

    engine.beginBatch();
    engine.template.setVariableValue(first, "batched");
    await engine.template.applyData({ second: "applied" });
    engine.endBatch();
    expect(variables.mock.calls[1][0]).toMatchObject({
      transactionId: documents.mock.calls[1][0].transactionId,
      source: "mixed",
      changes: expect.arrayContaining([
        expect.objectContaining({ key: "first", before: "direct", after: "batched" }),
        expect.objectContaining({ key: "second", before: "b", after: "applied" }),
      ]),
    });
  });

  it("suppresses definitions, create/remove, load, and no-op variable writes", async () => {
    const { engine, first } = setup();
    const events = vi.fn();
    engine.event.subscribeVariableChanges(events);
    engine.template.setVariableValue(first, "a");
    engine.template.updateVariable(first, {
      type: "text",
      key: "renamed",
      required: true,
      defaultValue: null,
    });
    const temporary = engine.template.createVariable({
      type: "number",
      key: "temporary",
      required: false,
      defaultValue: 0,
    });
    engine.template.removeVariable(temporary);
    const saved = engine.document.saveToString();
    await engine.document.loadFromString(saved);
    expect(events).not.toHaveBeenCalled();
  });
});
