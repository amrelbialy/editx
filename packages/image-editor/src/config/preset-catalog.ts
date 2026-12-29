import type {
  ImageEditorConfig,
  PresetCatalogSource,
  PresetGroup,
  ShapePreset,
  TextCatalogPreset,
} from "./config.types";
import { DEFAULT_SHAPE_PRESET_GROUPS, DEFAULT_TEXT_PRESET_GROUPS } from "./presets";
import { resolveShapePresetGroups, resolveTextPresetGroups } from "./resolve-presets";

export const DEFAULT_PRESET_CATALOG_SOURCE: PresetCatalogSource = {
  type: "remote",
  version: "2026.12.4",
  manifestUrl: "https://editxcatalog.blob.core.windows.net/presets/2026.12.4/manifest.json",
};

export interface PresetCatalogGroups {
  text: PresetGroup<TextCatalogPreset>[];
  shapes: PresetGroup<ShapePreset>[];
}

export const LOCAL_PRESET_CATALOG: PresetCatalogGroups = {
  text: DEFAULT_TEXT_PRESET_GROUPS,
  shapes: DEFAULT_SHAPE_PRESET_GROUPS,
};

export function resolvePresetCatalogConfig(
  config: ImageEditorConfig,
  catalog: PresetCatalogGroups,
): ImageEditorConfig {
  const text = config.text ?? {};
  const shapes = config.shapes ?? {};
  const textGroups = resolveTextPresetGroups({
    builtIn: catalog.text,
    presetGroups: text.presetGroups,
    additionalPresetGroups: text.additionalPresetGroups,
    legacyPresets: text.presets,
  });
  const shapeGroups = resolveShapePresetGroups({
    builtIn: catalog.shapes,
    presetGroups: shapes.presetGroups,
    additionalPresetGroups: shapes.additionalPresetGroups,
    legacyPresets: shapes.presets,
    defaultColor: shapes.defaultColor,
  });

  return {
    ...config,
    text: { ...text, presets: undefined, presetGroups: textGroups, additionalPresetGroups: [] },
    shapes: {
      ...shapes,
      presets: undefined,
      presetGroups: shapeGroups,
      additionalPresetGroups: [],
    },
  };
}

export function replacesWholeCatalog(config: ImageEditorConfig): boolean {
  return (
    replaces(config.text?.presetGroups, config.text?.presets?.length) &&
    replaces(config.shapes?.presetGroups, config.shapes?.presets?.length)
  );
}

function replaces(groups: unknown[] | undefined, legacyLength: number | undefined): boolean {
  return groups !== undefined || (legacyLength ?? 0) > 0;
}
