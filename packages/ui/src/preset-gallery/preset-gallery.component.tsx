import { useState } from "react";
import { SearchInput } from "../search-input/search-input.component.js";
import { PresetCategoryRow } from "./preset-category-row.component.js";
import type { PresetGalleryItem, PresetGalleryProps } from "./preset-gallery.types.js";
import { usePresetSearch } from "./use-preset-search.js";

export function PresetGallery<T extends PresetGalleryItem>(props: PresetGalleryProps<T>) {
  const { groups, labels, onSelect, renderThumbnail, searchable = true } = props;

  const [query, setQuery] = useState("");
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);

  const { groups: visibleGroups, hasResults } = usePresetSearch(groups, query, searchable);

  return (
    <div className="flex flex-col gap-3">
      {searchable && (
        <SearchInput
          value={query}
          onValueChange={setQuery}
          placeholder={labels.search}
          ariaLabel={labels.search}
          clearLabel={labels.clear}
        />
      )}
      {hasResults ? (
        <div className="flex flex-col gap-4">
          {visibleGroups.map((group) => (
            <PresetCategoryRow
              key={group.id}
              label={group.label}
              presets={group.presets}
              expanded={expandedGroupId === group.id}
              onToggleExpand={() =>
                setExpandedGroupId((current) => (current === group.id ? null : group.id))
              }
              labels={labels}
              onSelect={onSelect}
              renderThumbnail={renderThumbnail}
            />
          ))}
        </div>
      ) : (
        <p className="py-6 text-center text-fluid text-muted-foreground">{labels.noResults}</p>
      )}
    </div>
  );
}
