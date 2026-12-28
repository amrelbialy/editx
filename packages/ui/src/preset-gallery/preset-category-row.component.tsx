import { Button } from "../button/button.component.js";
import { CarouselRow } from "../carousel-row/carousel-row.component.js";
import { PresetCard } from "../preset-card/preset-card.component.js";
import type { PresetGalleryItem, PresetGalleryProps } from "./preset-gallery.types.js";

interface PresetCategoryRowProps<T extends PresetGalleryItem>
  extends Pick<PresetGalleryProps<T>, "labels" | "onSelect" | "renderThumbnail"> {
  label: string;
  presets: readonly T[];
  expanded: boolean;
  onToggleExpand: () => void;
}

/** How many tiles a collapsed row shows before "More (N)". */
const VISIBLE_COUNT = 3;

/**
 * One gallery category: a header with a "More (N)" / "Less" toggle, a collapsed
 * horizontal carousel and an expanded grid.
 */
export function PresetCategoryRow<T extends PresetGalleryItem>(props: PresetCategoryRowProps<T>) {
  const { label, presets, expanded, onToggleExpand, onSelect, labels, renderThumbnail } = props;

  const hasMore = presets.length > VISIBLE_COUNT;
  const visible = expanded ? presets : presets.slice(0, VISIBLE_COUNT);

  const cards = visible.map((preset) => (
    <PresetCard
      key={preset.id}
      ariaLabel={preset.label}
      label={preset.label}
      onClick={() => onSelect(preset)}
      className={expanded ? "min-w-0" : "w-32 shrink-0"}
    >
      {renderThumbnail(preset)}
    </PresetCard>
  ));

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-fluid font-medium text-foreground">{label}</span>
        {hasMore && (
          <Button
            variant="ghost"
            size="sm"
            className="h-auto px-2 py-0.5 text-fluid text-muted-foreground"
            aria-expanded={expanded}
            onClick={onToggleExpand}
          >
            {expanded ? labels.less : labels.more(presets.length - VISIBLE_COUNT)}
          </Button>
        )}
      </div>

      {expanded ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">{cards}</div>
      ) : (
        <CarouselRow
          ariaLabel={label}
          leftLabel={labels.scrollLeft}
          rightLabel={labels.scrollRight}
        >
          {cards}
        </CarouselRow>
      )}
    </div>
  );
}
