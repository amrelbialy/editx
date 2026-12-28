import { useEffect, useMemo, useState } from "react";
import type { PresetGalleryGroup, PresetGalleryItem } from "./preset-gallery.types.js";

/** Delay before a typed query takes effect, in ms. */
const DEBOUNCE_MS = 150;

/**
 * Debounced, case-insensitive preset search. Matches a query against each
 * preset's `label` and its category `label`; a category-label match keeps all
 * of that category's presets. Empty categories are not shown.
 */
export function usePresetSearch<T extends PresetGalleryItem>(
  groups: readonly PresetGalleryGroup<T>[],
  query: string,
  searchable: boolean = true,
) {
  const [debounced, setDebounced] = useState(query);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query), DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [query]);

  return useMemo(() => {
    const needle = searchable ? debounced.trim().toLowerCase() : "";
    const filtered: PresetGalleryGroup<T>[] = [];
    for (const group of groups) {
      if (group.presets.length === 0) continue;
      if (!needle || group.label.toLowerCase().includes(needle)) {
        filtered.push(group);
        continue;
      }
      const presets = group.presets.filter((p) => p.label.toLowerCase().includes(needle));
      if (presets.length > 0) filtered.push({ ...group, presets });
    }

    return { groups: filtered, hasResults: filtered.length > 0 };
  }, [groups, debounced, searchable]);
}
