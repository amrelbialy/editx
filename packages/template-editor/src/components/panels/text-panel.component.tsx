import type { EditxEngine } from "@editx/engine";
import { Button, PresetGallery, SearchInput } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { textPresetGroups } from "../../config/text-preset-catalog";
import { insertTextPreset, insertTypefaceText } from "../../hooks/insert-block";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { TypefaceSource } from "../../template-editor.types";
import { galleryLabels } from "./gallery-labels";
import { PresetThumbnail } from "./preset-thumbnail.component";
import { SourceSelect } from "./source-select.component";

interface TextPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  sources: readonly TypefaceSource[];
}

const typefaceGalleryLabels = { ...galleryLabels, noResults: en.noTypefaces };

export const TextPanel: React.FC<TextPanelProps> = (props) => {
  const { engine, run, sources } = props;
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const source = sources.find((candidate) => candidate.id === sourceId) ?? sources[0];
  const catalog = useSourceList(source, query);

  return (
    <section aria-label={en.text} className="flex flex-col gap-3 p-3">
      <PresetGallery
        groups={textPresetGroups}
        labels={galleryLabels}
        renderThumbnail={(preset) => <PresetThumbnail preset={preset} />}
        onSelect={(preset) => run(() => insertTextPreset(engine, preset))}
      />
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
          ) : source ? (
            <PresetGallery
              searchable={false}
              groups={[
                {
                  id: source.id,
                  label: en.typefaces,
                  presets: catalog.items.map((definition) => ({
                    id: definition.id,
                    label: definition.family,
                    definition,
                  })),
                },
              ]}
              labels={typefaceGalleryLabels}
              renderThumbnail={({ label }) => (
                <span className="text-xl" style={{ fontFamily: label }}>
                  Aa
                </span>
              )}
              onSelect={({ definition }) =>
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
            />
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
