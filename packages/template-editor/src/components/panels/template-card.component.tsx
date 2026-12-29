import { Button, cn } from "@editx/ui";
import type React from "react";
import { en } from "../../i18n/en";
import type { TemplateCatalogItem } from "../../template-editor.types";

interface TemplateCardProps {
  className?: string;
  disabled: boolean;
  item: TemplateCatalogItem;
  onOpen: (item: TemplateCatalogItem) => void;
}

export const TemplateCard: React.FC<TemplateCardProps> = (props) => {
  const { className, disabled, item, onOpen } = props;
  return (
    <Button
      variant="ghost"
      className={cn(
        "h-auto min-w-0 flex-col items-stretch justify-start gap-1.5 whitespace-normal p-1 text-left",
        className,
      )}
      aria-label={en.openTemplate(item.label)}
      disabled={disabled}
      onClick={() => onOpen(item)}
    >
      <span className="aspect-[4/3] overflow-hidden rounded-md border border-border bg-muted">
        <img
          src={item.thumbnail.url}
          alt={item.thumbnail.alt ?? ""}
          width={item.thumbnail.width}
          height={item.thumbnail.height}
          draggable={false}
          loading="lazy"
          className="size-full object-contain"
        />
      </span>
      <span className="line-clamp-2 h-[2lh] w-full shrink-0 px-1 text-xs">{item.label}</span>
    </Button>
  );
};
