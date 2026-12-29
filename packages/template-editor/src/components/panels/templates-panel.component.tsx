import { Button, SearchInput } from "@editx/ui";
import { ArrowLeft } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { useDocumentReplacement } from "../../hooks/use-document-replacement";
import { useLoadOnScroll } from "../../hooks/use-load-on-scroll";
import { useTemplateCatalog } from "../../hooks/use-template-catalog";
import { useTemplateOpen } from "../../hooks/use-template-open";
import { en } from "../../i18n/en";
import type { TemplateCatalogItem, TemplateCatalogProvider } from "../../template-editor.types";
import { TemplateCard } from "./template-card.component";
import { TemplateCategoryRow } from "./template-category-row.component";

interface TemplatesPanelProps {
  onOpened: () => void;
  provider?: TemplateCatalogProvider;
  replacement: ReturnType<typeof useDocumentReplacement>;
}

export const TemplatesPanel: React.FC<TemplatesPanelProps> = (props) => {
  const { onOpened, provider, replacement } = props;
  const panelRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const search = query.trim();
  const catalog = useTemplateCatalog(provider, search, categoryId);
  const opening = useTemplateOpen(provider, replacement, onOpened);
  const category = catalog.categories.find(({ id }) => id === categoryId);
  const detailLabel = search ? en.templateSearchResults : category?.label;
  const detailed = detailLabel !== undefined;
  const detailRow = search
    ? catalog.rows[0]
    : catalog.rows.find((row) => row.category === category);
  const items = detailRow?.items ?? [];
  const busy = opening.busy || replacement.busy;
  const disabled = busy || (catalog.loading && !catalog.loadingMore);
  const nextPage =
    detailed && !busy && !catalog.loading && !catalog.error ? catalog.loadMore : undefined;
  const canObserve = typeof IntersectionObserver !== "undefined";
  const endRef = useLoadOnScroll(canObserve ? nextPage : undefined);

  useEffect(() => {
    if (category && !search) backRef.current?.focus({ preventScroll: true });
  }, [category, search]);

  const open = (item: TemplateCatalogItem) => {
    void opening.open(item);
  };
  const scrollToTop = () => {
    const scroller = panelRef.current?.parentElement;
    if (scroller) scroller.scrollTop = 0;
  };
  const selectCategory = (id: string | null) => {
    scrollToTop();
    setQuery("");
    setCategoryId(id);
    if (id === null) searchRef.current?.focus({ preventScroll: true });
  };

  if (!provider) {
    return <p className="p-3 text-muted-foreground text-sm">{en.noTemplateCatalog}</p>;
  }

  return (
    <section ref={panelRef} aria-label={en.templates} className="flex flex-col gap-3 p-3">
      <div className="sticky top-0 z-10 -mx-3 -mt-3 flex flex-col gap-2 border-border border-b bg-card p-3">
        <SearchInput
          ref={searchRef}
          ariaLabel={en.searchTemplates}
          placeholder={en.searchTemplates}
          clearLabel={en.clearSearch}
          value={query}
          disabled={busy}
          onValueChange={(value) => {
            if (value.trim() !== search) scrollToTop();
            if (value.trim()) setCategoryId(null);
            setQuery(value);
          }}
        />
        {detailed && (
          <div className="flex items-center gap-2 text-sm">
            <Button
              ref={backRef}
              aria-label={en.backToTemplates}
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={busy}
              onClick={() => selectCategory(null)}
            >
              <ArrowLeft />
              {en.templates}
            </Button>
            <span aria-hidden="true">/</span>
            <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{detailLabel}</span>
          </div>
        )}
      </div>
      {(catalog.error || opening.error) && (
        <p role="alert" className="text-destructive text-sm">
          {catalog.error ?? opening.error}
        </p>
      )}
      {catalog.error && (
        <Button variant="outline" disabled={busy} onClick={catalog.retry}>
          {en.retryTemplates}
        </Button>
      )}
      {!catalog.loading &&
        !catalog.error &&
        catalog.rows.every((row) => row.items.length === 0) && (
          <p className="py-6 text-center text-muted-foreground text-sm">{en.noTemplates}</p>
        )}
      {detailed ? (
        <section aria-label={detailLabel} className="grid grid-cols-2 gap-2">
          {items.map((item) => (
            <TemplateCard key={item.id} item={item} disabled={disabled} onOpen={open} />
          ))}
        </section>
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          {catalog.rows.map((row) => (
            <TemplateCategoryRow
              key={row.category.id}
              row={row}
              disabled={disabled}
              onMore={selectCategory}
              onOpen={open}
            />
          ))}
        </div>
      )}
      {(catalog.loading || busy) && (
        <p role="status" className="text-muted-foreground text-sm">
          {en.loadingTemplates}
        </p>
      )}
      {nextPage &&
        (canObserve ? (
          <div ref={endRef} aria-hidden="true" className="h-px" />
        ) : (
          <Button variant="outline" onClick={nextPage}>
            {en.loadMoreTemplates}
          </Button>
        ))}
    </section>
  );
};
