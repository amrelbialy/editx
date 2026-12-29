import { Button } from "@editx/ui";
import type React from "react";
import type { TemplateCatalogRow } from "../../hooks/use-template-catalog";
import { en } from "../../i18n/en";
import type { TemplateCatalogItem } from "../../template-editor.types";
import { TemplateCard } from "./template-card.component";

interface TemplateCategoryRowProps {
  disabled: boolean;
  row: TemplateCatalogRow;
  onMore: (categoryId: string) => void;
  onOpen: (item: TemplateCatalogItem) => void;
}

export const TemplateCategoryRow: React.FC<TemplateCategoryRowProps> = (props) => {
  const { disabled, row, onMore, onOpen } = props;
  const visible = row.items.slice(0, 3);
  const hasMore = row.hasMore || row.items.length > visible.length;

  if (row.items.length === 0) return null;
  return (
    <section aria-label={row.category.label} className="flex flex-col gap-1.5">
      <header className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-sm">{row.category.label}</h3>
        {hasMore && (
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onMore(row.category.id)}
          >
            {en.more}
            <span className="sr-only">{en.moreTemplates(row.category.label)}</span>
          </Button>
        )}
      </header>
      <div className="grid grid-cols-3 gap-2">
        {visible.map((item) => (
          <TemplateCard key={item.id} item={item} disabled={disabled} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
};
