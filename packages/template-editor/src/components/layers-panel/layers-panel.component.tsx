import { Button } from "@editx/ui";
import type React from "react";

interface LayersPanelProps {
  layers: readonly {
    id: number;
    label: string;
    depth: number;
    selected: boolean;
    selectable: boolean;
  }[];
  onSelect: (id: number) => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = (props) => {
  const { layers, onSelect } = props;

  return (
    <section
      aria-label="Layers"
      className="min-h-0 overflow-auto border-t p-3 @3xl/editor:border-t-0 @3xl/editor:border-l"
    >
      <h2 className="mb-2 font-semibold text-sm">Layers</h2>
      {layers.length === 0 ? (
        <p className="text-muted-foreground text-sm">No layers on this page.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {layers.map(({ id, label, depth, selected, selectable }) => (
            <li key={id} style={{ paddingInlineStart: `${depth * 0.75}rem` }}>
              <Button
                size="sm"
                variant={selected ? "default" : "ghost"}
                className="w-full justify-start"
                aria-pressed={selected}
                disabled={!selectable}
                onClick={() => onSelect(id)}
              >
                <span className="truncate">{label}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
