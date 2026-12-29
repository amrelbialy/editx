import type { EditxEngine } from "@editx/engine";
import { Separator } from "@editx/ui";
import type React from "react";
import type { LayerRow as LayerRowData } from "../../hooks/use-document-navigation";
import { en } from "../../i18n/en";
import { LayerRow } from "./layers/layer-row.component";
import { PageList } from "./layers/page-list.component";

interface LayersPanelProps {
  engine: EditxEngine;
  pages: readonly { id: number; name: string }[];
  activePageId: number | null;
  selectedPageId: number | null;
  layers: readonly LayerRowData[];
  run: (action: () => void) => void;
  onNavigatePage: (id: number) => void;
  onAddPage?: () => void;
}

/** Combined Pages + Layers panel: page management above the active page's layer tree. */
export const LayersPanel: React.FC<LayersPanelProps> = (props) => {
  const { engine, pages, activePageId, selectedPageId, layers, run } = props;

  return (
    <div className="flex flex-col gap-3 p-3">
      <PageList
        pages={pages}
        activePageId={activePageId}
        selectedPageId={selectedPageId}
        onSelect={(id) => {
          props.onNavigatePage(id);
          run(() => engine.block.select(id));
        }}
        onAdd={props.onAddPage}
        onDuplicate={(id) => run(() => engine.scene.duplicatePage(id))}
        onMove={(id, index) => run(() => engine.scene.movePage(id, index))}
        onDelete={(id) => run(() => engine.scene.removePage(id))}
      />
      <Separator />
      <section aria-label={en.layers} className="flex flex-col gap-1.5">
        <span className="flex h-7 items-center font-medium text-fluid text-muted-foreground">
          {en.layers}
        </span>
        {layers.length === 0 ? (
          <p className="text-muted-foreground text-sm">{en.noLayers}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {layers.map((layer) => (
              <LayerRow key={layer.id} layer={layer} engine={engine} run={run} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
