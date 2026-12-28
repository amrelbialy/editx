import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TemplateEditor } from "./template-editor";
import { createMockEngine } from "./test-utils.test-utils";

const { createEngineMock } = vi.hoisted(() => ({ createEngineMock: vi.fn() }));
vi.mock("@editx/engine/konva", () => ({ createEngine: createEngineMock }));

beforeEach(() => {
  createEngineMock.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("TemplateEditor lifecycle failures and races", () => {
  it("shows a normalized factory error and safely invokes onError", async () => {
    createEngineMock.mockRejectedValue("factory unavailable");
    const onError = vi.fn(() => {
      throw new Error("consumer error");
    });

    render(<TemplateEditor onError={onError} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("factory unavailable");
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0][0]).toEqual(expect.any(Error));
  });

  it("disposes once and shows an error when scene creation fails", async () => {
    const mock = createMockEngine(() => Promise.reject(new Error("page failed")));
    createEngineMock.mockResolvedValue(mock.engine);
    const onError = vi.fn();

    render(<TemplateEditor onError={onError} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("page failed");

    expect(mock.subscriptions.historyRemoved).toHaveBeenCalledOnce();
    expect(mock.subscriptions.zoomRemoved).toHaveBeenCalledOnce();
    expect(mock.dispose).toHaveBeenCalledOnce();
    expect(onError).toHaveBeenCalledOnce();
  });

  it("ignores history notifications until scene camera initialization completes", async () => {
    const mock = createMockEngine();
    let cameraReady = false;
    vi.mocked(mock.engine.editor.getZoom).mockImplementation(() => {
      if (!cameraReady) throw new Error("camera not initialized");
      return 1;
    });
    mock.sceneCreate.mockImplementation(async () => {
      mock.emitHistory(true, false);
      cameraReady = true;
    });
    createEngineMock.mockResolvedValue(mock.engine);
    const onReady = vi.fn();
    const onError = vi.fn();

    render(<TemplateEditor onReady={onReady} onError={onError} />);
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());

    expect(onError).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  it("disposes a late factory result and suppresses callbacks after unmount", async () => {
    let resolveFactory: ((engine: unknown) => void) | undefined;
    createEngineMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFactory = resolve;
        }),
    );
    const mock = createMockEngine();
    const onReady = vi.fn();
    const onError = vi.fn();
    const view = render(<TemplateEditor onReady={onReady} onError={onError} />);

    view.unmount();
    resolveFactory?.(mock.engine);
    await waitFor(() => expect(mock.dispose).toHaveBeenCalledOnce());

    expect(mock.sceneCreate).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it("unsubscribes and disposes once while scene creation is pending", async () => {
    let resolveScene: (() => void) | undefined;
    const mock = createMockEngine(
      () =>
        new Promise<void>((resolve) => {
          resolveScene = resolve;
        }),
    );
    createEngineMock.mockResolvedValue(mock.engine);
    const onReady = vi.fn();
    const view = render(<TemplateEditor onReady={onReady} />);

    await waitFor(() => expect(resolveScene).toBeTypeOf("function"));
    view.unmount();
    resolveScene?.();
    await Promise.resolve();

    expect(mock.subscriptions.historyRemoved).toHaveBeenCalledOnce();
    expect(mock.subscriptions.zoomRemoved).toHaveBeenCalledOnce();
    expect(mock.dispose).toHaveBeenCalledOnce();
    expect(onReady).not.toHaveBeenCalled();
  });

  it("does not route a throwing readiness callback to onError", async () => {
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const onError = vi.fn();
    const onReady = vi.fn(() => {
      throw new Error("consumer failure");
    });

    render(<TemplateEditor onReady={onReady} onError={onError} />);
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());

    expect(onError).not.toHaveBeenCalled();
  });
});
