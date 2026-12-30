import type { EditxEngine, FontFaceReference, TypefaceDefinition } from "@editx/engine";
import { Button, SearchInput, Section } from "@editx/ui";
import type React from "react";
import { useMemo, useState } from "react";
import { useLoadOnScroll } from "../../hooks/use-load-on-scroll";
import { useSourceList } from "../../hooks/use-source-list";
import { en } from "../../i18n/en";
import type { TypefaceSource } from "../../template-editor.types";
import { useBlockPropertiesState } from "../properties-bar/use-block-properties-state";
import { SourceSelect } from "./source-select.component";
import { TypefaceRow } from "./typeface-row.component";

interface TypefaceOption {
  family: string;
  definition?: TypefaceDefinition;
}

interface TypefacesPanelProps {
  engine: EditxEngine;
  blockId: number;
  sources: readonly TypefaceSource[];
  run: (action: () => void) => void;
}

export const TypefacesPanel: React.FC<TypefacesPanelProps> = (props) => {
  const { engine, blockId, sources, run } = props;
  const { textState, getStyleRange, refresh } = useBlockPropertiesState({
    engine,
    blockId,
    isText: true,
    isImage: false,
    isGraphic: false,
  });
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const source = sources.find(({ id }) => id === sourceId) ?? sources[0];
  const catalog = useSourceList(source, query);
  const nextPage = !catalog.loading && !catalog.error ? catalog.loadMore : undefined;
  const canObserve = typeof IntersectionObserver !== "undefined";
  const endRef = useLoadOnScroll(canObserve ? nextPage : undefined);

  const definitions = useMemo(
    () =>
      source
        ? catalog.items.map((item) =>
            item.sourceId === source.id ? item : { ...item, sourceId: source.id },
          )
        : [],
    [catalog.items, source],
  );
  const inFile = documentTypefaces(engine, query);
  const renderRow = ({ family, definition }: TypefaceOption) => (
    <TypefaceRow
      key={typefaceKey({ family, definition })}
      engine={engine}
      family={family}
      definition={definition}
      selected={
        definition
          ? textState?.fontFace?.sourceId === definition.sourceId &&
            textState.fontFace.typefaceId === definition.id
          : textState?.fontFamily === family && !textState.fontFace
      }
      selectedFace={textState?.fontFace}
      fontWeight={textState?.fontWeight}
      fontStyle={textState?.fontStyle}
      onSelect={(reference?: FontFaceReference) =>
        run(() => {
          const { start, end } = getStyleRange();
          if (!definition) {
            engine.block.setTextFontFamily(blockId, start, end, family);
          } else {
            if (!reference) throw new Error(`Typeface "${family}" has no faces.`);
            if (!engine.typeface.get(reference.sourceId, reference.typefaceId)) {
              engine.typeface.register(definition);
            }
            engine.block.setTextFontFace(blockId, start, end, reference);
          }
          refresh();
        })
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <SearchInput
        ariaLabel={en.searchTypefaces}
        placeholder={en.searchTypefaces}
        clearLabel={en.clearSearch}
        value={query}
        onValueChange={setQuery}
      />
      {inFile.size > 0 && (
        <section aria-label={en.typefacesInFile}>
          <Section label={en.typefacesInFile}>
            {[...inFile.values()].sort((a, b) => a.family.localeCompare(b.family)).map(renderRow)}
          </Section>
        </section>
      )}
      {sources.length > 0 && (
        <section aria-label={en.allTypefaces}>
          <Section label={en.allTypefaces} separator>
            <SourceSelect
              label={en.typefaceSource}
              sources={sources}
              value={source?.id ?? ""}
              onChange={setSourceId}
            />
            {definitions.map((definition) => renderRow({ family: definition.family, definition }))}
            {catalog.loading && (
              <p role="status" className="text-sm">
                {en.loading}
              </p>
            )}
            {catalog.error && (
              <>
                <p role="alert" className="text-destructive text-sm">
                  {catalog.error}
                </p>
                <Button variant="outline" onClick={catalog.loadMore ?? catalog.reload}>
                  {en.retryTypefaces}
                </Button>
              </>
            )}
            {!catalog.loading && !catalog.error && definitions.length === 0 && (
              <p className="text-muted-foreground text-sm">{en.noTypefaces}</p>
            )}
            {canObserve && nextPage && <div ref={endRef} aria-hidden="true" className="h-px" />}
            {!canObserve && nextPage && (
              <Button variant="outline" onClick={nextPage}>
                {en.more}
              </Button>
            )}
          </Section>
        </section>
      )}
    </div>
  );
};

function typefaceKey({ family, definition }: TypefaceOption) {
  return definition ? JSON.stringify([definition.sourceId, definition.id]) : family;
}

function documentTypefaces(engine: EditxEngine, query: string) {
  const unique = new Map<string, TypefaceOption>();
  const search = query.trim().toLowerCase();
  for (const blockId of engine.block.findByType("text")) {
    for (const { style } of engine.block.getTextRuns(blockId)) {
      const reference = style.fontFace;
      const definition = reference && engine.typeface.get(reference.sourceId, reference.typefaceId);
      const option = { family: definition?.family ?? style.fontFamily ?? "Arial", definition };
      if (option.family.toLowerCase().includes(search)) unique.set(typefaceKey(option), option);
    }
  }
  return unique;
}
