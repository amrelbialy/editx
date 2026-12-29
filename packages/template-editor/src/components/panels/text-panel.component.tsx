import type { EditxEngine } from "@editx/engine";
import { Button, PresetCard, SearchInput } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import type { HostedCatalogTextPreset } from "../../config/hosted-preset.types";
import { type TextPreset, textPresetGroups } from "../../config/text-preset-catalog";
import { insertTextPreset, insertTypefaceText } from "../../hooks/insert-block";
import { insertHostedSimpleTextPreset } from "../../hooks/insert-hosted-simple-text-preset";
import { insertTextFragment } from "../../hooks/insert-text-fragment";
import type { HostedPresetCatalogState } from "../../hooks/use-hosted-preset-catalog";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { TypefaceSource } from "../../template-editor.types";
import { HorizontalPreview } from "./horizontal-preview.component";
import { HostedPresetThumbnail } from "./hosted-preset-thumbnail.component";
import { PresetBrowser } from "./preset-browser.component";
import { PresetGallerySkeleton } from "./preset-gallery-skeleton.component";
import { PresetThumbnail } from "./preset-thumbnail.component";
import { SourceSelect } from "./source-select.component";

interface TextPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  sources: readonly TypefaceSource[];
  presetCatalog: HostedPresetCatalogState;
}

export const TextPanel: React.FC<TextPanelProps> = (props) => {
  const { engine, run, sources, presetCatalog } = props;
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const source = sources.find((candidate) => candidate.id === sourceId) ?? sources[0];
  const catalog = useSourceList(source, query);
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
      {sources.length > 0 && (
        <div className="flex flex-col gap-2 border-border border-t pt-3">
          <SourceSelect
            label={en.typefaceSource}
            sources={sources}
            value={source?.id ?? ""}
            onChange={setSourceId}
          />
          <SearchInput
            ariaLabel={en.searchTypefaces}
            placeholder={en.searchTypefaces}
            clearLabel={en.clearSearch}
            value={query}
            onValueChange={setQuery}
          />
          {catalog.loading ? (
            <p className="text-muted-foreground text-sm">{en.loading}</p>
          ) : catalog.error ? (
            <p role="alert" className="text-destructive text-sm">
              {catalog.error}
            </p>
          ) : source && catalog.items.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground text-sm">{en.noTypefaces}</p>
          ) : source ? (
            <HorizontalPreview label={en.typefaces}>
              {catalog.items.map((definition) => (
                <PresetCard
                  key={definition.id}
                  ariaLabel={definition.family}
                  label={definition.family}
                  className="basis-[44%] shrink-0 snap-start"
                  onClick={() =>
                    run(() => {
                      const normalized = { ...definition, sourceId: source.id };
                      engine.typeface.register(normalized);
                      const face = normalized.faces[0];
                      if (!face) throw new Error(`Typeface "${normalized.family}" has no faces.`);
                      insertTypefaceText(engine, normalized.family, {
                        sourceId: source.id,
                        typefaceId: normalized.id,
                        faceId: face.id,
                      });
                    })
                  }
                >
                  <span className="text-xl" style={{ fontFamily: definition.family }}>
                    Aa
                  </span>
                </PresetCard>
              ))}
            </HorizontalPreview>
          ) : null}
          {catalog.loadMore && (
            <Button variant="outline" disabled={catalog.loading} onClick={catalog.loadMore}>
              {en.more}
            </Button>
          )}
        </div>
      )}
    </section>
  );
};
