import type { EditxEngine } from "@editx/engine";
import { useEffect, useState } from "react";
import { readPageLabel } from "../utils/page-label";
import { readLayerLock } from "./layer-lock";

export interface LayerRow {
  id: number;
  type: "graphic" | "text" | "group" | "image";
  label: string;
  depth: number;
  selected: boolean;
  selectable: boolean;
  visible: boolean;
  locked: boolean;
  canUnlock: boolean;
  styleEditable: boolean;
  contentReplaceable: boolean;
}

function readNavigation(engine: EditxEngine) {
  const pages = engine.scene.getPages().map((id, index) => {
    const { name } = engine.scene.getPageProperties(id);
    return { id, ...readPageLabel(id, index, name) };
  });
  const activePageId = engine.scene.getCurrentPage();
  const selected = new Set(engine.block.findAllSelected());
  const layers: LayerRow[] = [];
  function readLayers(parent: number, depth: number) {
    for (const id of [...engine.block.getChildren(parent)].reverse()) {
      const type = engine.block.getType(id);
      if (type !== "graphic" && type !== "text" && type !== "group" && type !== "image") continue;
      const effective = engine.block.getEffectiveCapabilities(id);
      layers.push({
        id,
        type,
        label: engine.block.getName(id) || type,
        depth,
        selected: selected.has(id),
        selectable: effective.selectable,
        styleEditable: effective.styleEditable,
        contentReplaceable: effective.contentReplaceable,
        visible: engine.block.isVisible(id),
        ...readLayerLock(engine, id, effective),
      });
      if (type === "group") readLayers(id, depth + 1);
    }
  }
  if (activePageId !== null) readLayers(activePageId, 0);
  const selectedPageId = pages.find(({ id }) => selected.has(id))?.id ?? null;
  return { pages, activePageId, selectedPageId, layers };
}

export function useDocumentNavigation(engine: EditxEngine | null) {
  const [snapshot, setSnapshot] = useState<ReturnType<typeof readNavigation> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!engine) {
      setSnapshot(null);
      setError(null);
      return;
    }
    let scheduled = false;
    let disposed = false;
    const refresh = () => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!disposed) setSnapshot(readNavigation(engine));
      });
    };
    const unsubscribe = [
      engine.document.onChanged(refresh),
      engine.scene.onActivePageChanged(refresh),
      engine.scene.onPageOrderChanged(refresh),
      engine.block.onSelectionChanged(refresh),
    ];
    setSnapshot(readNavigation(engine));
    return () => {
      disposed = true;
      for (const stop of unsubscribe) stop();
    };
  }, [engine]);

  function run(action: () => void) {
    try {
      action();
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  return { snapshot, error, run };
}
