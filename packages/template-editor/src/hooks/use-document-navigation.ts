import type { EditxEngine } from "@editx/engine";
import { useEffect, useState } from "react";
import { en } from "../i18n/en";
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
  deletable: boolean;
  duplicatable: boolean;
  styleEditable: boolean;
  contentReplaceable: boolean;
}

function readNavigation(engine: EditxEngine) {
  const pages = engine.scene.getPages().map((id, index) => {
    const { name } = engine.scene.getPageProperties(id);
    const ordinalLabel = en.pageName(index + 1);
    return { id, ordinalLabel, name: !name || name === `page-${id}` ? ordinalLabel : name };
  });
  const activePageId = engine.scene.getCurrentPage();
  const selected = new Set(engine.block.findAllSelected());
  const layers: LayerRow[] = [];
  function readLayers(parent: number, depth: number) {
    for (const id of [...engine.block.getChildren(parent)].reverse()) {
      const type = engine.block.getType(id);
      if (type !== "graphic" && type !== "text" && type !== "group" && type !== "image") continue;
      const { selectable, deletable, duplicatable, styleEditable, contentReplaceable } =
        engine.block.getEffectiveCapabilities(id);
      layers.push({
        id,
        type,
        label: engine.block.getName(id) || type,
        depth,
        selected: selected.has(id),
        selectable,
        deletable,
        duplicatable,
        styleEditable,
        contentReplaceable,
        visible: engine.block.isVisible(id),
        ...readLayerLock(engine, id),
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
    const refresh = () => setSnapshot(readNavigation(engine));
    const unsubscribe = [
      engine.document.onChanged(refresh),
      engine.scene.onActivePageChanged(refresh),
      engine.scene.onPageOrderChanged(refresh),
      engine.block.onSelectionChanged(refresh),
    ];
    refresh();
    return () => {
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
