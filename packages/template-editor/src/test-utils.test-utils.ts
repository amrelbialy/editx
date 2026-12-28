import type { EditxEngine } from "@editx/engine";
import { vi } from "vitest";

export interface MockEngine {
  engine: EditxEngine;
  dispose: ReturnType<typeof vi.fn>;
  sceneCreate: ReturnType<typeof vi.fn>;
  documentSetProperties: ReturnType<typeof vi.fn>;
  subscriptions: {
    historyRemoved: ReturnType<typeof vi.fn>;
    zoomRemoved: ReturnType<typeof vi.fn>;
  };
  emitHistory(canUndo: boolean, canRedo: boolean): void;
  emitZoom(zoom: number): void;
}

export function createMockEngine(
  createPage: () => Promise<void> = () => Promise.resolve(),
): MockEngine {
  const historyListeners = new Set<() => void>();
  const zoomListeners = new Set<(zoom: number) => void>();
  const historyRemoved = vi.fn();
  const zoomRemoved = vi.fn();
  const dispose = vi.fn();
  const sceneCreate = vi.fn(createPage);
  const documentSetProperties = vi.fn();
  let canUndo = false;
  let canRedo = false;
  let zoom = 1;

  const emitHistory = (undo: boolean, redo: boolean) => {
    canUndo = undo;
    canRedo = redo;
    for (const listener of historyListeners) listener();
  };
  const emitZoom = (nextZoom: number) => {
    zoom = nextZoom;
    for (const listener of zoomListeners) listener(nextZoom);
  };
  const editor = {
    setPageViewMode: vi.fn(),
    setCanvasInteractionEnabled: vi.fn(),
    isCanvasInteractionEnabled: vi.fn(() => true),
    getZoom: vi.fn(() => zoom),
    zoomIn: vi.fn(() => emitZoom(zoom + 0.1)),
    zoomOut: vi.fn(() => emitZoom(zoom - 0.1)),
    resetZoom: vi.fn(() => emitZoom(1)),
    fitToScreen: vi.fn(() => emitZoom(0.75)),
    undo: vi.fn(() => emitHistory(false, true)),
    redo: vi.fn(() => emitHistory(true, false)),
  };
  const engine = {
    editor,
    scene: {
      create: sceneCreate,
      getPages: () => [],
      getCurrentPage: () => null,
      onActivePageChanged: () => () => {},
      onPageOrderChanged: () => () => {},
    },
    document: { onChanged: () => () => {}, setProperties: documentSetProperties },
    template: {
      listVariables: () => [],
      listImagePlaceholders: () => [],
      getPreflightReport: () => ({ ready: true, errors: [] }),
    },
    block: { findAllSelected: () => [], onSelectionChanged: () => () => {} },
    canUndo: vi.fn(() => canUndo),
    canRedo: vi.fn(() => canRedo),
    clearHistory: vi.fn(() => emitHistory(false, false)),
    dispose,
    onHistoryChanged: vi.fn((listener: () => void) => {
      historyListeners.add(listener);
      return () => {
        historyListeners.delete(listener);
        historyRemoved();
      };
    }),
    onZoomChanged: vi.fn((listener: (value: number) => void) => {
      zoomListeners.add(listener);
      return () => {
        zoomListeners.delete(listener);
        zoomRemoved();
      };
    }),
  } as unknown as EditxEngine;

  return {
    engine,
    dispose,
    sceneCreate,
    documentSetProperties,
    subscriptions: { historyRemoved, zoomRemoved },
    emitHistory,
    emitZoom,
  };
}
