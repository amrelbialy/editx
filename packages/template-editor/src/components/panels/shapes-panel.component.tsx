import type { EditxEngine } from "@editx/engine";
import { Button, PresetGallery } from "@editx/ui";
import type React from "react";
import { useMemo, useState } from "react";
import { createImageShapePresets, shapePresetGroups } from "../../config/shape-preset-catalog";
import { insertShapePreset } from "../../hooks/insert-block";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { AssetSource } from "../../template-editor.types";
import { galleryLabels } from "./gallery-labels";
import { PresetThumbnail } from "./preset-thumbnail.component";
import { SourceSelect } from "./source-select.component";

interface ShapesPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  sources: readonly AssetSource[];
}

export const ShapesPanel: React.FC<ShapesPanelProps> = (props) => {
  const { engine, run, sources } = props;
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const source = sources.find((candidate) => candidate.id === sourceId) ?? sources[0];
  const selectedSourceId = source?.id;
  const catalog = useSourceList(source, "");
  const groups = useMemo(
    () => [
      ...shapePresetGroups,
      {
        id: "image",
        label: "Image",
        presets: selectedSourceId ? createImageShapePresets(selectedSourceId, catalog.items) : [],
      },
    ],
    [selectedSourceId, catalog.items],
  );

  return (
    <section aria-label={en.shapes} className="flex flex-col gap-3 p-3">
      {sources.length > 0 && (
        <SourceSelect
          label={en.assetSource}
          sources={sources}
          value={source?.id ?? ""}
          onChange={setSourceId}
        />
      )}
      {catalog.loading && <p className="text-muted-foreground text-sm">{en.loading}</p>}
      {catalog.error && (
        <p role="alert" className="text-destructive text-sm">
          {catalog.error}
        </p>
      )}
      <PresetGallery
        groups={groups}
        labels={galleryLabels}
        renderThumbnail={(shape) => <PresetThumbnail preset={shape} />}
        onSelect={(shape) => run(() => insertShapePreset(engine, shape))}
      />
      {catalog.loadMore && (
        <Button variant="outline" disabled={catalog.loading} onClick={catalog.loadMore}>
          {en.more}
        </Button>
      )}
    </section>
  );
};
