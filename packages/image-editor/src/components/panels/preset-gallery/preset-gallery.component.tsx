import { GalleryThumbnail, PresetGallery as SharedPresetGallery } from "@editx/ui";
import { useMemo } from "react";
import type { PresetGroup } from "../../../config/config.types";
import { useTranslation } from "../../../i18n/i18n-context";
import type { TranslationKey } from "../../../i18n/translations/en";

interface GalleryPreset {
  id: string;
  label: string;
  thumbnailUrl?: string;
}

interface PresetGalleryProps<T extends GalleryPreset> {
  /** Resolved preset categories (built-in / config / legacy already merged). */
  groups: PresetGroup<T>[];
  /** Insert the preset with this id. */
  onSelect: (id: string) => void;
}

export const PresetGallery = <T extends GalleryPreset>(props: PresetGalleryProps<T>) => {
  const { groups, onSelect } = props;

  const { t } = useTranslation();

  const translatedGroups = useMemo(
    () =>
      groups.map((g) => ({
        ...g,
        label: g.labelKey ? t(g.labelKey as TranslationKey, g.label) : g.label,
      })),
    [groups, t],
  );

  return (
    <SharedPresetGallery
      groups={translatedGroups}
      labels={{
        search: t("gallery.search"),
        clear: t("gallery.clear"),
        more: (count) => `${t("gallery.more")} (${count})`,
        less: t("gallery.less"),
        noResults: t("gallery.noResults"),
        scrollLeft: t("gallery.scrollLeft"),
        scrollRight: t("gallery.scrollRight"),
      }}
      renderThumbnail={(preset) => (
        <GalleryThumbnail key={preset.thumbnailUrl} src={preset.thumbnailUrl} />
      )}
      onSelect={(preset) => onSelect(preset.id)}
    />
  );
};
