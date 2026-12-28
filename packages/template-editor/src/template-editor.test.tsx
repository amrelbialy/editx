import { EditxEngine } from "@editx/engine";
import { render, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TemplateEditor } from "./template-editor";
import type { TemplateEditorHandle } from "./template-editor.types";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TemplateEditor", () => {
  it("creates a headless empty page before firing onReady", async () => {
    const onReady = vi.fn<(handle: TemplateEditorHandle) => void>();
    const view = render(
      <TemplateEditor className="host-class" style={{ minHeight: 120 }} onReady={onReady} />,
    );

    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    const { engine } = onReady.mock.calls[0][0];
    const page = engine.scene.getCurrentPage();

    expect(engine).toBeInstanceOf(EditxEngine);
    expect(engine.getRenderer()).toBeNull();
    expect(engine.scene.getPages()).toEqual([page]);
    expect(engine.scene.getPageProperties(page!)).toMatchObject({ width: 1080, height: 1080 });
    expect(engine.canUndo()).toBe(false);
    expect(engine.canRedo()).toBe(false);
    expect(view.container.firstElementChild).toHaveClass("te-theme", "te-mount", "host-class");
    expect(view.container.firstElementChild).toHaveStyle({ minHeight: "120px" });
  });

  it("does not recreate the engine or refire readiness when callbacks change", async () => {
    const first = vi.fn<(handle: TemplateEditorHandle) => void>();
    const second = vi.fn<(handle: TemplateEditorHandle) => void>();
    const view = render(<TemplateEditor onReady={first} />);

    await waitFor(() => expect(first).toHaveBeenCalledOnce());
    view.rerender(<TemplateEditor onReady={second} />);
    await Promise.resolve();

    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  it("isolates StrictMode generations and disposes every engine once", async () => {
    const disposals = new Map<EditxEngine, number>();
    const originalDispose = EditxEngine.prototype.dispose;
    vi.spyOn(EditxEngine.prototype, "dispose").mockImplementation(function (this: EditxEngine) {
      disposals.set(this, (disposals.get(this) ?? 0) + 1);
      originalDispose.call(this);
    });
    const onReady = vi.fn<(handle: TemplateEditorHandle) => void>();

    const view = render(
      <StrictMode>
        <TemplateEditor onReady={onReady} />
      </StrictMode>,
    );
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    view.unmount();

    expect(disposals.size).toBe(2);
    expect([...disposals.values()]).toEqual([1, 1]);
  });
});
