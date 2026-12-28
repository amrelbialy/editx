import type { EditxEngine, TemplateVariable, TemplateVariableDefinition } from "@editx/engine";
import { Button, PresetGallery, SearchInput, Section } from "@editx/ui";
import { Image } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { AssetSource } from "../../template-editor.types";
import { galleryLabels } from "./gallery-labels";
import { SourceSelect } from "./source-select.component";
import { VariableRow } from "./variable-row.component";

interface PersonalizationPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  sources: readonly AssetSource[];
}

export const PersonalizationPanel: React.FC<PersonalizationPanelProps> = (props) => {
  const { engine, run, sources } = props;
  const variables = engine.template.listVariables();
  const placeholders = engine.template.listImagePlaceholders();
  const replaceable = placeholders.filter((placeholder) => placeholder.permissions.replace);
  const [placeholderKey, setPlaceholderKey] = useState(replaceable[0]?.key ?? "");
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const source = sources.find((candidate) => candidate.id === sourceId) ?? sources[0];
  const catalog = useSourceList(source, query);
  const selectedPlaceholder = placeholders.find((item) => item.key === placeholderKey);
  const editableVariables = variables.filter(({ type }) => type !== "image");
  const updateVariable = async (
    variable: TemplateVariable,
    value: TemplateVariableDefinition["defaultValue"],
  ) => {
    const result = await engine.template.applyData({ [variable.key]: value });
    if (!result.success) throw new Error(result.errors.map(({ message }) => message).join(" "));
  };

  const replaceImage = (assetId: string) => {
    if (!source || !selectedPlaceholder) return;
    void engine.template
      .replaceImagePlaceholder(selectedPlaceholder.key, { sourceId: source.id, assetId })
      .then(() => setError(""))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)));
  };
  const report = engine.template.getPreflightReport();

  return (
    <section aria-label={en.personalize} className="flex flex-col gap-3 p-3">
      <Section label={en.personalizedContent}>
        {editableVariables.length ? (
          editableVariables.map((variable) => (
            <VariableRow
              key={variable.id}
              engine={engine}
              variable={variable}
              personalization
              run={run}
              updateValue={updateVariable}
            />
          ))
        ) : (
          <p className="text-muted-foreground text-sm">{en.noVariables}</p>
        )}
      </Section>
      <Section label={en.imagePlaceholders} separator>
        {!replaceable.length ? (
          <p className="text-muted-foreground text-sm">
            {placeholders.length ? en.noReplaceableImagePlaceholders : en.noImagePlaceholders}
          </p>
        ) : (
          <>
            <SourceSelect
              label={en.assetSource}
              sources={sources}
              value={source?.id ?? ""}
              onChange={setSourceId}
            />
            <div className="flex flex-wrap gap-1.5">
              {placeholders.map((placeholder) => (
                <Button
                  key={placeholder.id}
                  size="sm"
                  variant={placeholderKey === placeholder.key ? "default" : "outline"}
                  disabled={!placeholder.permissions.replace}
                  onClick={() => setPlaceholderKey(placeholder.key)}
                >
                  {placeholder.key}
                </Button>
              ))}
            </div>
            {selectedPlaceholder && source ? (
              <>
                <SearchInput
                  ariaLabel={en.searchImages}
                  placeholder={en.searchImages}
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
                ) : (
                  <PresetGallery
                    searchable={false}
                    groups={[{ id: source.id, label: source.label, presets: catalog.items }]}
                    labels={{ ...galleryLabels, noResults: en.noAssets }}
                    renderThumbnail={(asset) =>
                      asset.thumbnailUrl ? (
                        <img
                          src={asset.thumbnailUrl}
                          alt=""
                          draggable={false}
                          className="size-full object-cover"
                        />
                      ) : (
                        <Image aria-hidden="true" className="size-8 text-muted-foreground" />
                      )
                    }
                    onSelect={(asset) => replaceImage(asset.id)}
                  />
                )}
                {catalog.loadMore && (
                  <Button variant="outline" disabled={catalog.loading} onClick={catalog.loadMore}>
                    {en.more}
                  </Button>
                )}
              </>
            ) : (
              <p className="text-muted-foreground text-sm">
                {source ? en.choosePlaceholder : en.noAssetSource}
              </p>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </Section>
      <Section label={en.templateValidation} separator>
        {report.ready ? (
          <p className="text-muted-foreground text-xs">{en.templateReady}</p>
        ) : (
          <ul className="flex list-disc flex-col gap-1 pl-4 text-destructive text-xs">
            {report.errors.map((item) => (
              <li key={`${item.key}-${item.code}`}>
                {item.key}: {item.message}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </section>
  );
};
