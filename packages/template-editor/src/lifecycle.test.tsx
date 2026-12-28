import { EditxEngine } from "@editx/engine";
import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TemplateEditor } from "./template-editor";

const probe = new EditxEngine();
const scenePrototype = Object.getPrototypeOf(probe.scene) as {
  create: (options?: { width?: number; height?: number }) => Promise<void>;
};
probe.dispose();

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TemplateEditor lifecycle failures and races", () => {
  it("normalizes unknown initialization failures and disposes once", async () => {
    vi.spyOn(scenePrototype, "create").mockRejectedValue("not ready");
    const dispose = vi.spyOn(EditxEngine.prototype, "dispose");
    const onError = vi.fn();

    const view = render(<TemplateEditor onError={onError} />);
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    view.unmount();

    expect(onError.mock.calls[0][0]).toEqual(expect.any(Error));
    expect(onError.mock.calls[0][0].message).toBe("not ready");
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("suppresses callbacks and disposes once after cancellation during initialization", async () => {
    let resolveCreate: (() => void) | undefined;
    vi.spyOn(scenePrototype, "create").mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const dispose = vi.spyOn(EditxEngine.prototype, "dispose");
    const onReady = vi.fn();
    const onError = vi.fn();

    const view = render(<TemplateEditor onReady={onReady} onError={onError} />);
    await waitFor(() => expect(resolveCreate).toBeTypeOf("function"));
    view.unmount();
    resolveCreate?.();
    await Promise.resolve();
    await Promise.resolve();

    expect(onReady).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("suppresses a late initialization failure after cancellation", async () => {
    let rejectCreate: ((error: unknown) => void) | undefined;
    vi.spyOn(scenePrototype, "create").mockImplementation(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectCreate = reject;
        }),
    );
    const dispose = vi.spyOn(EditxEngine.prototype, "dispose");
    const onError = vi.fn();

    const view = render(<TemplateEditor onError={onError} />);
    await waitFor(() => expect(rejectCreate).toBeTypeOf("function"));
    view.unmount();
    rejectCreate?.(new Error("late failure"));
    await Promise.resolve();
    await Promise.resolve();

    expect(onError).not.toHaveBeenCalled();
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("does not route a throwing readiness callback to onError", async () => {
    const onError = vi.fn();
    const onReady = vi.fn(() => {
      throw new Error("consumer failure");
    });

    render(<TemplateEditor onReady={onReady} onError={onError} />);
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());

    expect(onError).not.toHaveBeenCalled();
  });
});
