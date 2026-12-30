import type { EditxEngine } from "@editx/engine";
import { type FC, useEffect, useRef, useState } from "react";
import { createLayerActions } from "../../../hooks/create-layer-actions";
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { BlockActionControls } from "./block-action-controls.component";

interface BlockActionOverlayProps {
  engine: EditxEngine;
  layers: readonly LayerRow[];
  run: (action: () => void) => void;
}

export const BlockActionOverlay: FC<BlockActionOverlayProps> = (props) => {
  const { engine, layers, run } = props;
  const viewportRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const actions = createLayerActions(
    engine,
    layers.filter((layer) => layer.selected),
    run,
  );
  const blockId = actions.primary?.id;

  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    const bar = barRef.current;
    if (blockId === undefined || !viewport || !bar) {
      setPosition(null);
      return;
    }

    const update = () => {
      const rect =
        engine.editor.getSelectedBlockScreenRect() ?? engine.editor.getBlockScreenRect(blockId);
      const { clientWidth: width, clientHeight: height } = viewport;
      const { offsetWidth: barWidth, offsetHeight: barHeight } = bar;
      if (
        !rect ||
        height < barHeight + 16 ||
        rect.x >= width ||
        rect.y >= height ||
        rect.x + rect.width <= 0 ||
        rect.y + rect.height <= 0
      ) {
        setPosition(null);
        return;
      }

      const margin = 8;
      const above = rect.y - barHeight - 32;
      const below = rect.y + rect.height + margin;
      setPosition({
        left: Math.max(
          margin,
          Math.min(rect.x + (rect.width - barWidth) / 2, width - barWidth - margin),
        ),
        top: Math.max(
          margin,
          Math.min(above >= margin ? above : below, height - barHeight - margin),
        ),
      });
    };

    update();
    const resize = new ResizeObserver(update);
    resize.observe(viewport);
    resize.observe(bar);
    const unsubscribe = [
      engine.onPanChanged(update),
      engine.onZoomChanged(update),
      engine.onBlockTransform(update),
      engine.document.onChanged(update),
      engine.block.onSelectionChanged(update),
    ];
    return () => {
      resize.disconnect();
      for (const stop of unsubscribe) stop();
    };
  }, [blockId, engine]);

  if (blockId === undefined) return null;

  return (
    <div ref={viewportRef} className="pointer-events-none absolute inset-0 z-10">
      <div
        ref={barRef}
        className="pointer-events-auto absolute w-max max-w-[calc(100%-1rem)]"
        style={position ?? { visibility: "hidden" }}
      >
        <BlockActionControls actions={actions} />
      </div>
    </div>
  );
};
