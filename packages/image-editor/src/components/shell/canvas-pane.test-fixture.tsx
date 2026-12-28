import { render } from "@testing-library/react";
import React from "react";
import { vi } from "vitest";
import { ImageEditorProvider } from "../../config/config-context";
import { CanvasPane } from "./canvas-pane";

export type DblClickCb = (blockId: number, pos: { x: number; y: number }) => void;
type BindingDirectionFixture = "one-way" | "two-way" | "inline";

interface CanvasPaneEngineFixture {
  readonly engine: unknown;
  readonly fire: (blockId: number) => void;
  readonly changeBinding: (direction: BindingDirectionFixture | undefined) => void;
  readonly notifyDocument: () => void;
  readonly notifyHistory: () => void;
}

export function makeEngine(opts: {
  type: string;
  parent: number | null;
  context: number[];
  imageFill?: { src: string } | null;
  templateBinding?: BindingDirectionFixture;
}): CanvasPaneEngineFixture {
  let dblCb: DblClickCb | null = null;
  let documentCb: (() => void) | null = null;
  let historyCb: (() => void) | null = null;
  let templateBinding = opts.templateBinding;
  return {
    engine: {
      on: vi.fn(),
      off: vi.fn(),
      onHistoryChanged: (callback: () => void) => {
        historyCb = callback;
        return () => {};
      },
      document: {
        getProperties: () => ({
          kind: templateBinding ? "editx-template" : "editx-document",
        }),
        onChanged: (callback: () => void) => {
          documentCb = callback;
          return () => {};
        },
      },
      template: {
        getBindingForBlock: () =>
          templateBinding === "one-way" || templateBinding === "two-way"
            ? { direction: templateBinding }
            : null,
        getInlineTextBindingForBlock: () =>
          templateBinding === "inline" ? { id: "inline" } : null,
      },
      block: {
        onBlockDoubleClick: (callback: DblClickCb) => {
          dblCb = callback;
          return () => {};
        },
        getType: () => opts.type,
        getParent: () => opts.parent,
        getGroupContext: () => opts.context,
        getFillImage: () => opts.imageFill ?? null,
        onStateChanged: () => () => {},
        select: vi.fn(),
      },
    },
    fire: (blockId: number) => dblCb?.(blockId, { x: 0, y: 0 }),
    changeBinding: (direction: typeof templateBinding) => {
      templateBinding = direction;
    },
    notifyDocument: () => documentCb?.(),
    notifyHistory: () => historyCb?.(),
  };
}

export function renderPane(engine: unknown) {
  render(
    <ImageEditorProvider>
      <CanvasPane
        canvasRef={React.createRef<HTMLDivElement>()}
        engine={engine as never}
        activeTool="select"
        selectedShapeId={null}
        selectedBlockType={null}
        hasSelectedBlock={false}
        blockActions={{} as never}
        rotateFlip={{
          handleRotateClockwise: vi.fn(),
          handleRotateCounterClockwise: vi.fn(),
          handleFlipHorizontal: vi.fn(),
          handleFlipVertical: vi.fn(),
        }}
        replaceImage={vi.fn()}
        onContextualReset={vi.fn()}
        onDone={vi.fn()}
      />
    </ImageEditorProvider>,
  );
}
