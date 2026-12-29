import type { EditxEngine } from "@editx/engine";
import { useCallback, useState } from "react";
import type { PropertySidePanel } from "../properties/property-store";

function readImageSrc(engine: EditxEngine | null, blockId: number | undefined): string | null {
  if (!engine || blockId === undefined) return null;
  const type = engine.block.getType(blockId);
  if (type === "graphic") return engine.block.getFillImage(blockId)?.src ?? null;
  if (type !== "image") return null;
  const source = engine.block.getImageSource(blockId);
  return source.type === "url" ? source.url : engine.block.getPageImageSrc(blockId) || null;
}

/** Contextual-bar property panel, scoped to the block it was opened for. */
export function usePropertyPanel(engine: EditxEngine | null, selectedId: number | undefined) {
  const [state, setState] = useState<{ panel: PropertySidePanel; blockId?: number }>({
    panel: null,
  });

  // Any selection change (including deselect + reselect) closes the panel.
  if (state.panel !== null && state.blockId !== selectedId) {
    setState({ panel: null });
  }
  const panel = state.blockId === selectedId ? state.panel : null;
  const setPanel = useCallback(
    (next: PropertySidePanel) => setState({ panel: next, blockId: selectedId }),
    [selectedId],
  );

  return {
    panel,
    setPanel,
    imageSrc: panel === "filter" ? readImageSrc(engine, selectedId) : null,
  };
}
