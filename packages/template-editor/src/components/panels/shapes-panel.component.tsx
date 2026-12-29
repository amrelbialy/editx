import type { EditxEngine } from "@editx/engine";
import type React from "react";
import type { HostedShapePreset } from "../../config/hosted-preset.types";
import { type ShapePreset, shapePresetGroups } from "../../config/shape-preset-catalog";
import { insertShapePreset } from "../../hooks/insert-block";
import { insertHostedShapePreset } from "../../hooks/insert-hosted-shape-preset";
import type { HostedPresetCatalogState } from "../../hooks/use-hosted-preset-catalog";
import { en } from "../../i18n/en";
import { HostedPresetThumbnail } from "./hosted-preset-thumbnail.component";
import { PresetBrowser } from "./preset-browser.component";
import { PresetGallerySkeleton } from "./preset-gallery-skeleton.component";
import { PresetThumbnail } from "./preset-thumbnail.component";

interface ShapesPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  presetCatalog: HostedPresetCatalogState;
}

type PanelShapePreset = ShapePreset | HostedShapePreset;

export const ShapesPanel: React.FC<ShapesPanelProps> = (props) => {
  const { engine, run, presetCatalog } = props;
  const groups: readonly { id: string; label: string; presets: readonly PanelShapePreset[] }[] =
    presetCatalog.status === "ready" ? presetCatalog.catalog.shapes : shapePresetGroups;

  return (
    <section aria-label={en.shapes} className="flex flex-col gap-3 p-3">
      {presetCatalog.status === "loading" ? (
        <PresetGallerySkeleton />
      ) : (
        <PresetBrowser
          label={en.shapes}
          groups={groups}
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
    </section>
  );
};
