import type { ReactNode } from "react";

export interface PresetGalleryItem {
  id: string;
  label: string;
}

export interface PresetGalleryGroup<T extends PresetGalleryItem> {
  id: string;
  label: string;
  presets: readonly T[];
}

export interface PresetGalleryLabels {
  search: string;
  clear: string;
  noResults: string;
  more: (hiddenCount: number) => string;
  less: string;
  scrollLeft: string;
  scrollRight: string;
}

export interface PresetGalleryProps<T extends PresetGalleryItem> {
  groups: readonly PresetGalleryGroup<T>[];
  labels: PresetGalleryLabels;
  /** Disable local search when results are already filtered by a catalog source. */
  searchable?: boolean;
  renderThumbnail: (preset: T) => ReactNode;
  onSelect: (preset: T) => void;
}
