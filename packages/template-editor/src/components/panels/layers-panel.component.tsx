import type { EditxEngine } from "@editx/engine";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@editx/ui";
import type React from "react";
import { performLayerAction } from "../../hooks/layer-actions";
import { toggleLayerLock } from "../../hooks/layer-lock";
import type { LayerRow } from "../../hooks/use-document-navigation";
import { en } from "../../i18n/en";

interface LayersPanelProps {
  layers: readonly LayerRow[];
  engine: EditxEngine;
  run: (action: () => void) => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = (props) => {
  const { layers, engine, run } = props;

  return (
    <section aria-label={en.layers} className="p-3">
      <h2 className="mb-2 font-semibold text-sm">{en.layers}</h2>
      {layers.length === 0 ? (
        <p className="text-muted-foreground text-sm">{en.noLayers}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {layers.map(
            ({
              id,
              label,
              depth,
              selected,
              selectable,
              visible,
              locked,
              canUnlock,
              deletable,
              duplicatable,
            }) => (
              <li
                key={id}
                className="flex items-center gap-1.5"
                style={{ paddingInlineStart: `${Math.min(depth, 4) * 0.5}rem` }}
              >
                <Button
                  size="sm"
                  variant={selected ? "default" : "ghost"}
                  className="min-w-0 flex-1 justify-start"
                  aria-pressed={selected}
                  disabled={!selectable}
                  onClick={() => run(() => engine.block.select(id))}
                >
                  <span className="truncate">{label}</span>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={visible ? en.hideLayer(label) : en.showLayer(label)}
                  onClick={() => run(() => engine.block.setVisible(id, !visible))}
                >
                  <span aria-hidden="true">{visible ? "◉" : "○"}</span>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={
                    canUnlock
                      ? en.unlockLayer(label)
                      : locked
                        ? en.lockedLayer(label)
                        : en.lockLayer(label)
                  }
                  disabled={locked && !canUnlock}
                  onClick={() => run(() => toggleLayerLock(engine, id))}
                >
                  <span aria-hidden="true">{locked ? "🔒" : "🔓"}</span>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="ghost" aria-label={en.layerOptions(label)}>
                      <span aria-hidden="true">⋯</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      disabled={!duplicatable}
                      onSelect={() => run(() => performLayerAction(engine, "duplicate", [id]))}
                    >
                      {en.duplicate}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!deletable}
                      onSelect={() => run(() => performLayerAction(engine, "delete", [id]))}
                    >
                      {en.delete}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
};
