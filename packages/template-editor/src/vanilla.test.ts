import type { EditorPlugin } from "@editx/engine";
import { cleanup, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockEngine } from "./test-utils.test-utils";
import { createTemplateEditor } from "./vanilla";

const { createEngineMock } = vi.hoisted(() => ({ createEngineMock: vi.fn() }));
vi.mock("@editx/engine/konva", () => ({ createEngine: createEngineMock }));

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  createEngineMock.mockReset();
});

describe("createTemplateEditor", () => {
  it("exposes the engine after readiness and clears it immediately on idempotent destroy", async () => {
    const target = document.createElement("div");
    target.id = "editor";
    document.body.append(target);
    const onReady = vi.fn();
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);

    const instance = createTemplateEditor("#editor", { onReady });
    expect(instance.engine).toBeNull();
    await waitFor(() => expect(instance.engine).not.toBeNull());
    expect(onReady).toHaveBeenCalledOnce();

    instance.destroy();
    expect(instance.engine).toBeNull();
    expect(mock.dispose).toHaveBeenCalledOnce();
    instance.destroy();
    expect(mock.dispose).toHaveBeenCalledOnce();
  });

  it("accepts an HTMLElement target", async () => {
    const target = document.createElement("section");
    document.body.append(target);
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const instance = createTemplateEditor(target);

    await waitFor(() => expect(instance.engine).not.toBeNull());
    expect(target.querySelector(".te-mount")).not.toBeNull();
    instance.destroy();
  });

  it("updates the controlled mode without recreating the engine", async () => {
    const target = document.createElement("div");
    document.body.append(target);
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const instance = createTemplateEditor(target, { mode: "creator" });

    await waitFor(() => expect(instance.engine).not.toBeNull());
    instance.update({ mode: "preview" });

    expect(instance.engine).toBe(mock.engine);
    await waitFor(() =>
      expect(mock.engine.editor.setCanvasInteractionEnabled).toHaveBeenLastCalledWith(false),
    );
    instance.update({ mode: "personalization" });
    await waitFor(() =>
      expect(mock.engine.editor.setCanvasInteractionEnabled).toHaveBeenLastCalledWith(true),
    );
    instance.destroy();
  });

  it("updates the template provider without recreating the engine or repeating readiness", async () => {
    const target = document.createElement("div");
    document.body.append(target);
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const onReady = vi.fn();
    const listCategories = vi.fn(() => ({ items: [] }));
    const instance = createTemplateEditor(target, { onReady });
    await waitFor(() => expect(instance.engine).not.toBeNull());

    instance.update({
      templateCatalog: {
        listCategories,
        listTemplates: () => ({ items: [] }),
        getDocument: () => ({ type: "json", json: "{}" }),
      },
    });
    target.querySelector<HTMLButtonElement>('button[aria-label="Templates"]')?.click();

    await waitFor(() => expect(listCategories).toHaveBeenCalledOnce());
    expect(createEngineMock).toHaveBeenCalledOnce();
    expect(onReady).toHaveBeenCalledOnce();
    instance.destroy();
  });

  it("loads the initial native JSON document before notifying the host", async () => {
    const target = document.createElement("div");
    document.body.append(target);
    const mock = createMockEngine();
    const order: string[] = [];
    mock.documentLoadFromString.mockImplementation(() => {
      order.push("load");
      return Promise.resolve();
    });
    createEngineMock.mockResolvedValue(mock.engine);
    const instance = createTemplateEditor(target, {
      initialDocument: { type: "json", json: '{"kind":"editx-document"}' },
      onReady: () => order.push("ready"),
    });

    await waitFor(() => expect(instance.engine).not.toBeNull());

    expect(order).toEqual(["load", "ready"]);
    expect(mock.documentLoadFromString).toHaveBeenCalledWith('{"kind":"editx-document"}');
    instance.destroy();
  });

  it("reports invalid initial documents and suppresses readiness", async () => {
    const target = document.createElement("div");
    document.body.append(target);
    const mock = createMockEngine();
    mock.documentLoadFromString.mockRejectedValue(new Error("Invalid document"));
    createEngineMock.mockResolvedValue(mock.engine);
    const onReady = vi.fn();
    const onError = vi.fn();
    createTemplateEditor(target, {
      initialDocument: { type: "json", json: "invalid" },
      onReady,
      onError,
    });

    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(onError.mock.calls[0]?.[0]).toMatchObject({ message: "Invalid document" });
    expect(onReady).not.toHaveBeenCalled();
    expect(mock.dispose).toHaveBeenCalledOnce();
  });

  it("registers vanilla asset sources on engine.asset and forwards typeface sources", async () => {
    const target = document.createElement("div");
    document.body.append(target);
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const assetSource = {
      id: "media",
      label: "Media",
      list: () => ({ items: [] }),
      resolve: vi.fn(() => ({ url: "asset.png" })),
    };
    const typefaceSource = {
      id: "fonts",
      label: "Fonts",
      list: () => ({ items: [] }),
      resolve: vi.fn(() => ({ fallbackFamily: "Arial" })),
    };
    const instance = createTemplateEditor(target, {
      assetSources: [assetSource],
      typefaceSources: [typefaceSource],
    });

    await waitFor(() => expect(instance.engine).not.toBeNull());
    const options = createEngineMock.mock.calls[0]?.[0];
    expect(options.imageAssetResolver).toBeUndefined();
    await mock.engine.asset._getImageResolver("media")?.(
      { sourceId: "media", assetId: "hero" },
      new AbortController().signal,
      { purpose: "render" },
    );
    await options.typefaceResolver(
      { sourceId: "fonts", typefaceId: "inter", faceId: "regular" },
      new AbortController().signal,
      { purpose: "render" },
    );
    expect(mock.engine.asset.getSource("media")?.kind).toBe("image");
    expect(assetSource.resolve).toHaveBeenCalledOnce();
    expect(typefaceSource.resolve).toHaveBeenCalledOnce();
    instance.destroy();
  });

  it("installs plugins on engine.asset before loading the document", async () => {
    const target = document.createElement("div");
    document.body.append(target);
    const mock = createMockEngine();
    const order: string[] = [];
    const assetSource = {
      kind: "image" as const,
      id: "plugin-media",
      label: "Plugin media",
      list: () => ({ items: [] }),
      resolve: vi.fn(() => ({ url: "plugin-asset.png" })),
    };
    mock.documentLoadFromString.mockImplementation(() => {
      order.push("load");
      return Promise.resolve();
    });
    createEngineMock.mockResolvedValue(mock.engine);
    const plugin: EditorPlugin = {
      id: "test.provider",
      install({ asset }) {
        order.push("install");
        asset.addSource(assetSource);
      },
    };
    const instance = createTemplateEditor(target, {
      initialDocument: { type: "json", json: "{}" },
      plugins: [plugin],
    });

    await waitFor(() => expect(instance.engine).not.toBeNull());

    expect(order).toEqual(["install", "load"]);
    expect(mock.engine.asset.getSource("plugin-media")).toBe(assetSource);
    instance.destroy();
  });

  it("reports duplicate host and plugin source ids as initialization errors", async () => {
    const target = document.createElement("div");
    document.body.append(target);
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const onError = vi.fn();
    const source = { id: "media", label: "Media", list: () => ({ items: [] }), resolve: vi.fn() };
    createTemplateEditor(target, {
      assetSources: [source],
      plugins: [
        { id: "dup", install: ({ asset }) => asset.addSource({ ...source, kind: "image" }) },
      ],
      onError,
    });

    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(onError.mock.calls[0]?.[0]).toMatchObject({ code: "DUPLICATE_SOURCE" });
    expect(mock.dispose).toHaveBeenCalledOnce();
  });

  it("stays null and suppresses readiness when destroyed during initialization", async () => {
    let resolveFactory: ((engine: unknown) => void) | undefined;
    createEngineMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFactory = resolve;
        }),
    );
    const mock = createMockEngine();
    const target = document.createElement("div");
    document.body.append(target);
    const onReady = vi.fn();
    const instance = createTemplateEditor(target, { onReady });

    await waitFor(() => expect(resolveFactory).toBeTypeOf("function"));
    instance.destroy();
    resolveFactory?.(mock.engine);
    await waitFor(() => expect(mock.dispose).toHaveBeenCalledOnce());

    expect(instance.engine).toBeNull();
    expect(onReady).not.toHaveBeenCalled();
  });

  it("throws clear errors for missing, invalid, and non-element targets", () => {
    expect(() => createTemplateEditor("#missing")).toThrow(
      'createTemplateEditor: target element not found for selector "#missing".',
    );
    expect(() => createTemplateEditor("[")).toThrow('createTemplateEditor: invalid selector "[".');
    expect(() => createTemplateEditor(null as never)).toThrow(
      "createTemplateEditor: target must be an HTMLElement or CSS selector.",
    );
  });
});
