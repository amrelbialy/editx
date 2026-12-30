import type { EditxEngine } from "@editx/engine";
import type React from "react";
import type { HostedCatalogTextPreset } from "../../config/hosted-preset.types";
import { type TextPreset, textPresetGroups } from "../../config/text-preset-catalog";
import { insertTextPreset } from "../../hooks/insert-block";
import { insertHostedSimpleTextPreset } from "../../hooks/insert-hosted-simple-text-preset";
import { insertTextFragment } from "../../hooks/insert-text-fragment";
import type { HostedPresetCatalogState } from "../../hooks/use-hosted-preset-catalog";
import { en } from "../../i18n/en";
import { HostedPresetThumbnail } from "./hosted-preset-thumbnail.component";
import { PresetBrowser } from "./preset-browser.component";
import { PresetGallerySkeleton } from "./preset-gallery-skeleton.component";
import { PresetThumbnail } from "./preset-thumbnail.component";

interface TextPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  presetCatalog: HostedPresetCatalogState;
}

export const TextPanel: React.FC<TextPanelProps> = (props) => {
  const { engine, run, presetCatalog } = props;
  const presetGroups: readonly {
    id: string;
    label: string;
    presets: readonly (TextPreset | HostedCatalogTextPreset)[];
  }[] = presetCatalog.status === "ready" ? presetCatalog.catalog.text : textPresetGroups;

  return (
    <section aria-label={en.text} className="flex flex-col gap-3 p-3">
      {presetCatalog.status === "loading" ? (
        <PresetGallerySkeleton />
      ) : (
        <PresetBrowser
          label={en.text}
          groups={presetGroups}
          renderThumbnail={(preset) =>
            "origin" in preset ? (
              <HostedPresetThumbnail preset={preset} />
            ) : (
              <PresetThumbnail preset={preset} />
            )
          }
          onSelect={(preset) => {
            if ("fragmentUrl" in preset) {
              void insertTextFragment(engine, preset, run);
              return;
            }
            run(() =>
              "origin" in preset
                ? insertHostedSimpleTextPreset(engine, preset)
                : insertTextPreset(engine, preset),
            );
          }}
        />
      )}
    </section>
  );
};
