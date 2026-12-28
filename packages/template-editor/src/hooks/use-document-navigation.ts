import type { EditxEngine } from "@editx/engine";
import { useEffect, useState } from "react";

function readNavigation(engine: EditxEngine) {
  const pages = engine.scene.getPages().map((id, index) => {
    const { name } = engine.scene.getPageProperties(id);
    return { id, name: name || `Page ${index + 1}` };
  });
  const activePageId = engine.scene.getCurrentPage();
  const selected = new Set(engine.block.findAllSelected());
  const layers: {
    id: number;
    label: string;
    depth: number;
    selected: boolean;
    selectable: boolean;
  }[] = [];
  function readLayers(parent: number, depth: number) {
    for (const id of [...engine.block.getChildren(parent)].reverse()) {
      const type = engine.block.getType(id);
      if (type !== "graphic" && type !== "text" && type !== "group" && type !== "image") continue;
      layers.push({
        id,
        label: engine.block.getName(id) || type,
        depth,
        selected: selected.has(id),
        selectable: engine.block.getEffectiveCapabilities(id).selectable,
      });
      if (type === "group") readLayers(id, depth + 1);
    }
  }
  if (activePageId !== null) readLayers(activePageId, 0);
  return { pages, activePageId, layers };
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
