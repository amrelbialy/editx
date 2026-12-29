import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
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

describe("TemplateEditor", () => {
  it("renders loading, initializes the dedicated canvas, then exposes enabled controls", async () => {
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const onReady = vi.fn();
    const view = render(
      <TemplateEditor
        className="host-class"
        style={{ minHeight: 120 }}
        theme={{ colors: { primary: "rebeccapurple" } }}
        onReady={onReady}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading template editor");
    expect(screen.getByRole("button", { name: "Zoom options", exact: true })).toBeDisabled();
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());

    const mount = view.container.firstElementChild;
    const canvas = screen.getByTestId("canvas-viewport");
    expect(createEngineMock).toHaveBeenCalledWith(expect.objectContaining({ container: canvas }));
    expect(mock.sceneCreate).toHaveBeenCalledWith({ width: 1080, height: 1350 });
    expect(mock.documentSetProperties).toHaveBeenCalledWith({
      kind: "editx-template",
      metadata: { name: "Untitled template", description: "", tags: [], preview: null },
    });
    expect(mount).toHaveClass("te-theme", "te-mount", "host-class");
    expect(mount).toHaveStyle({ minHeight: "120px", "--primary": "rebeccapurple" });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom options", exact: true })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Redo" })).toBeDisabled();
  });

  it("drives zoom and history from engine notifications without local prediction", async () => {
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    render(<TemplateEditor />);
    const zoom = screen.getByRole("button", { name: "Zoom options", exact: true });
    await waitFor(() => expect(zoom).toBeEnabled());

    const canvas = screen.getByTestId("canvas-viewport");
    fireEvent.keyDown(canvas, { key: "+" });
    expect(mock.engine.editor.zoomIn).toHaveBeenCalledOnce();
    expect(zoom).toHaveTextContent("110%");

    fireEvent.keyDown(canvas, { key: "-" });
    fireEvent.keyDown(canvas, { key: "0" });
    expect(mock.engine.editor.zoomOut).toHaveBeenCalledOnce();
    expect(mock.engine.editor.fitToScreen).toHaveBeenCalledOnce();

    act(() => mock.emitHistory(true, false));
    expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
    fireEvent.keyDown(canvas, { key: "z", ctrlKey: true });
    expect(mock.engine.editor.undo).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Redo" })).toBeEnabled();
    fireEvent.keyDown(canvas, { key: "Z", ctrlKey: true, shiftKey: true });
    expect(mock.engine.editor.redo).toHaveBeenCalledOnce();
  });

  it("does not intercept host or text editing shortcuts", async () => {
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    render(
      <>
        <TemplateEditor />
        <input aria-label="Host property" />
      </>,
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Zoom options", exact: true })).toBeEnabled(),
    );

    const inlineEditor = document.createElement("textarea");
    screen.getByTestId("canvas-viewport").append(inlineEditor);
    fireEvent.keyDown(inlineEditor, { key: "z", ctrlKey: true });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Host property" }), {
      key: "z",
      ctrlKey: true,
    });
    expect(mock.engine.editor.undo).not.toHaveBeenCalled();
  });

  it("does not recreate or refire readiness when callback identities change", async () => {
    const mock = createMockEngine();
    createEngineMock.mockResolvedValue(mock.engine);
    const first = vi.fn();
    const second = vi.fn();
    const view = render(<TemplateEditor onReady={first} />);

    await waitFor(() => expect(first).toHaveBeenCalledOnce());
    view.rerender(<TemplateEditor onReady={second} />);

    expect(createEngineMock).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  it("uses the latest readiness callback while initialization is pending", async () => {
    let resolveScene: (() => void) | undefined;
    const mock = createMockEngine(
      () =>
        new Promise<void>((resolve) => {
          resolveScene = resolve;
        }),
    );
    createEngineMock.mockResolvedValue(mock.engine);
    const first = vi.fn();
    const second = vi.fn();
    const view = render(<TemplateEditor onReady={first} />);

    await waitFor(() => expect(resolveScene).toBeTypeOf("function"));
    view.rerender(<TemplateEditor onReady={second} />);
    resolveScene?.();
    await waitFor(() => expect(second).toHaveBeenCalledOnce());

    expect(first).not.toHaveBeenCalled();
    expect(createEngineMock).toHaveBeenCalledOnce();
  });

  it("keeps StrictMode generations independent and disposes each once", async () => {
    const mocks = [createMockEngine(), createMockEngine()];
    createEngineMock.mockResolvedValueOnce(mocks[0].engine).mockResolvedValueOnce(mocks[1].engine);
    const onReady = vi.fn();

    const view = render(
      <StrictMode>
        <TemplateEditor onReady={onReady} />
      </StrictMode>,
    );
    await waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    view.unmount();

    expect(mocks[0].dispose).toHaveBeenCalledOnce();
    expect(mocks[1].dispose).toHaveBeenCalledOnce();
  });
});
