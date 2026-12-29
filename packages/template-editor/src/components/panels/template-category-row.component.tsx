import { Button } from "@editx/ui";
import type React from "react";
import type { TemplateCatalogRow } from "../../hooks/use-template-catalog";
import { en } from "../../i18n/en";
import type { TemplateCatalogItem } from "../../template-editor.types";
import { HorizontalPreview } from "./horizontal-preview.component";
import { TemplateCard } from "./template-card.component";

interface TemplateCategoryRowProps {
  disabled: boolean;
  row: TemplateCatalogRow;
  onMore: (categoryId: string) => void;
  onOpen: (item: TemplateCatalogItem) => void;
}

export const TemplateCategoryRow: React.FC<TemplateCategoryRowProps> = (props) => {
  const { disabled, row, onMore, onOpen } = props;

  if (row.items.length === 0) return null;
  return (
    <section aria-label={row.category.label} className="flex min-w-0 flex-col gap-2">
      <header className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 font-medium text-sm [overflow-wrap:anywhere]">
          {row.category.label}
        </h3>
        <Button
          aria-label={en.moreTemplates(row.category.label)}
          variant="ghost"
          size="sm"
          className="shrink-0"
          disabled={disabled}
          onClick={() => onMore(row.category.id)}
        >
          {en.more}
        </Button>
      </header>
      <HorizontalPreview label={`${row.category.label} templates`}>
        {row.items.map((item) => (
          <TemplateCard
            key={item.id}
            className="basis-[44%] shrink-0 snap-start"
            item={item}
            disabled={disabled}
            onOpen={onOpen}
          />
        ))}
      </HorizontalPreview>
    </section>
  );
};
