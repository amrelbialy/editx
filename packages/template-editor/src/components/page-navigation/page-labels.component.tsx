import type { EditxEngine } from "@editx/engine";
import { type FC, useEffect, useState } from "react";

interface PageLabelsProps {
  engine: EditxEngine;
  pages: readonly { id: number; name: string; ordinalLabel: string }[];
}

export const PageLabels: FC<PageLabelsProps> = (props) => {
  const { engine, pages } = props;
  const [labels, setLabels] = useState<
    { id: number; text: string; x: number; y: number; width: number; inset: boolean }[]
  >([]);

  useEffect(() => {
    const update = () => {
      const zoom = engine.editor.getZoom();
      let previousBottom = Number.NEGATIVE_INFINITY;
      setLabels(
        pages.flatMap(({ id, name, ordinalLabel }) => {
          const bounds = engine.editor.getPageViewBounds(id);
          if (!bounds || !engine.block.isVisible(id)) return [];
          const origin = engine.editor.worldToScreen(bounds);
          if (!origin) return [];
          const inset = origin.y - previousBottom < 20;
          previousBottom = origin.y + bounds.height * zoom;
          return [
            {
              id,
              text: name === ordinalLabel ? ordinalLabel : `${ordinalLabel}: ${name}`,
              ...origin,
              width: bounds.width * zoom,
              inset,
            },
          ];
        }),
      );
    };
    update();
    const stopPan = engine.onPanChanged(update);
    const stopZoom = engine.onZoomChanged(update);
    return () => {
      stopPan();
      stopZoom();
    };
  }, [engine, pages]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {labels.map(({ id, text, x, y, width, inset }) => (
        <p
          key={id}
          className={`absolute truncate text-muted-foreground text-xs ${
            inset ? "bg-card/95 px-1.5" : "-translate-y-full pb-1"
          }`}
          style={{ left: x, top: y, width }}
        >
          {text}
        </p>
      ))}
    </div>
  );
};
