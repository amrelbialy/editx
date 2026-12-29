import { Button, SearchInput } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import type { useDocumentReplacement } from "../../hooks/use-document-replacement";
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
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const catalog = useTemplateCatalog(provider, query.trim(), categoryId);
  const opening = useTemplateOpen(provider, replacement, onOpened);
  const detailed = Boolean(query.trim() || catalog.categories.some(({ id }) => id === categoryId));
  const items = detailed ? (catalog.rows[0]?.items ?? []) : [];
  const disabled = catalog.loading || opening.busy || replacement.busy;

  const open = (item: TemplateCatalogItem) => {
    void opening.open(item);
  };
  const selectCategory = (id: string | null) => {
    setQuery("");
    setCategoryId(id);
  };

  if (!provider) {
    return <p className="p-3 text-muted-foreground text-sm">{en.noTemplateCatalog}</p>;
  }

  return (
    <section aria-label={en.templates} className="flex flex-col gap-3 p-3">
      <SearchInput
        ariaLabel={en.searchTemplates}
        placeholder={en.searchTemplates}
        clearLabel={en.clearSearch}
        value={query}
        disabled={opening.busy || replacement.busy}
        onValueChange={(value) => {
          if (value.trim()) setCategoryId(null);
          setQuery(value);
        }}
      />
      <nav aria-label={en.templateCategories} className="flex flex-wrap items-start gap-1.5">
        <Button
          size="sm"
          variant={categoryId === null ? "default" : "outline"}
          disabled={disabled}
          aria-pressed={!detailed}
          onClick={() => selectCategory(null)}
        >
          {en.allTemplates}
        </Button>
        {catalog.categories.map((category) => (
          <Button
            key={category.id}
            size="sm"
            className="h-auto min-h-7 max-w-full whitespace-normal py-1 [overflow-wrap:anywhere]"
            variant={category.id === categoryId ? "default" : "outline"}
            disabled={disabled}
            aria-pressed={category.id === categoryId}
            onClick={() => selectCategory(category.id)}
          >
            {category.label}
          </Button>
        ))}
      </nav>
      {(catalog.loading || opening.busy || replacement.busy) && (
        <p role="status" className="text-muted-foreground text-sm">
          {en.loadingTemplates}
        </p>
      )}
      {(catalog.error || opening.error) && (
        <p role="alert" className="text-destructive text-sm">
          {catalog.error ?? opening.error}
        </p>
      )}
      {catalog.error && (
        <Button variant="outline" disabled={disabled} onClick={catalog.retry}>
          {en.retryTemplates}
        </Button>
      )}
      {!catalog.loading &&
        !catalog.error &&
        catalog.rows.every((row) => row.items.length === 0) && (
          <p className="py-6 text-center text-muted-foreground text-sm">{en.noTemplates}</p>
        )}
      {detailed ? (
        <div className="grid grid-cols-2 gap-2">
          {items.map((item) => (
            <TemplateCard key={item.id} item={item} disabled={disabled} onOpen={open} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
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
      {catalog.loadMore && (
        <Button variant="outline" disabled={disabled} onClick={catalog.loadMore}>
          {en.more}
        </Button>
      )}
    </section>
  );
};
