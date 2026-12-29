import type { EditxEngine } from "@editx/engine";
import { Button, PresetGallery } from "@editx/ui";
import type React from "react";
import { useMemo, useState } from "react";
import type { HostedShapePreset } from "../../config/hosted-preset.types";
import {
  createImageShapePresets,
  type ShapePreset,
  shapePresetGroups,
} from "../../config/shape-preset-catalog";
import { insertShapePreset } from "../../hooks/insert-block";
import { insertHostedShapePreset } from "../../hooks/insert-hosted-shape-preset";
import type { HostedPresetCatalogState } from "../../hooks/use-hosted-preset-catalog";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { AssetSource } from "../../template-editor.types";
import { galleryLabels } from "./gallery-labels";
import { HostedPresetThumbnail } from "./hosted-preset-thumbnail.component";
import { PresetGallerySkeleton } from "./preset-gallery-skeleton.component";
import { PresetThumbnail } from "./preset-thumbnail.component";
import { SourceSelect } from "./source-select.component";

interface ShapesPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  sources: readonly AssetSource[];
  presetCatalog: HostedPresetCatalogState;
}

type PanelShapePreset = ShapePreset | HostedShapePreset;

export const ShapesPanel: React.FC<ShapesPanelProps> = (props) => {
  const { engine, run, sources, presetCatalog } = props;
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const source = sources.find((candidate) => candidate.id === sourceId) ?? sources[0];
  const catalog = useSourceList(source, "");
  const groups = useMemo(() => {
    const presetGroups: { id: string; label: string; presets: readonly PanelShapePreset[] }[] =
      presetCatalog.status === "ready" ? presetCatalog.catalog.shapes : shapePresetGroups;
    if (!source) return presetGroups;
    return [
      ...presetGroups,
      {
        id: `asset-source-${source.id}`,
        label: source.label,
        presets: createImageShapePresets(source.id, catalog.items),
      },
    ];
  }, [presetCatalog, source, catalog.items]);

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
      {presetCatalog.status === "loading" ? (
        <PresetGallerySkeleton />
      ) : (
        <PresetGallery
          groups={groups}
          labels={galleryLabels}
          renderThumbnail={(shape) =>
            "origin" in shape ? (
              <HostedPresetThumbnail preset={shape} />
            ) : (
              <PresetThumbnail preset={shape} />
            )
          }
          onSelect={(shape) =>
            run(() =>
              "origin" in shape
                ? insertHostedShapePreset(engine, shape)
                : insertShapePreset(engine, shape),
            )
          }
        />
      )}
      {catalog.loadMore && (
        <Button variant="outline" disabled={catalog.loading} onClick={catalog.loadMore}>
          {en.more}
        </Button>
      )}
    </section>
  );
};
