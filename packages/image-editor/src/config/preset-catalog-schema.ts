import type { PresetGroup, ShapePreset, TextPreset } from "./preset.types";
import { isTextPreset } from "./preset-catalog-text";
import {
  hasPresetIdentity,
  isPositiveNumber,
  isRecord,
  isShape,
  isShapeFill,
  isString,
  isStroke,
  optional,
} from "./preset-catalog-values";
import { prepareTextComposition } from "./text-composition";

export const PRESET_CATALOG_SCHEMA_VERSION = 1;

export interface PresetCatalogDocument {
  schemaVersion: 1;
  version: string;
  text: { groups: PresetGroup<TextPreset>[] };
  shapes: { groups: PresetGroup<ShapePreset>[] };
}

export function parsePresetCatalog(
  input: unknown,
  expectedVersion: string,
  manifestUrl: string,
): PresetCatalogDocument {
  if (!isRecord(input) || input.schemaVersion !== PRESET_CATALOG_SCHEMA_VERSION) {
    throw new Error("Unsupported preset catalog schema");
  }
  if (input.version !== expectedVersion) throw new Error("Preset catalog version mismatch");
  if (!isRecord(input.text) || !isGroups(input.text.groups, isTextPreset)) {
    throw new Error("Invalid text preset catalog groups");
  }
  if (!isRecord(input.shapes) || !isGroups(input.shapes.groups, isShapePreset)) {
    throw new Error("Invalid shape preset catalog groups");
  }
  for (const { presets } of input.text.groups) {
    for (const preset of presets) prepareTextComposition(preset);
  }
  return {
    schemaVersion: PRESET_CATALOG_SCHEMA_VERSION,
    version: expectedVersion,
    text: { groups: resolveThumbnails(input.text.groups, manifestUrl) },
    shapes: { groups: resolveThumbnails(input.shapes.groups, manifestUrl) },
  };
}

export function resolveCatalogUrl(version: string, manifestUrl: string, baseUrl: string): URL {
  const url = new URL(manifestUrl, baseUrl);
  const segments = url.pathname.split("/").map(decodeURIComponent);
  if (
    !/^https?:$/.test(url.protocol) ||
    !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(version) ||
    !segments.includes(version) ||
    segments.some((segment) => /^latest(?:\.json)?$/i.test(segment))
  ) {
    throw new Error("Preset catalog requires an HTTP(S) URL pinned to an exact version");
  }
  return url;
}

function isGroups<T>(
  value: unknown,
  isPreset: (value: unknown) => value is T,
): value is PresetGroup<T>[] {
  return (
    Array.isArray(value) &&
    value.every(
      (group: unknown) =>
        isRecord(group) &&
        isString(group.id) &&
        isString(group.label) &&
        optional(group.labelKey, isString) &&
        Array.isArray(group.presets) &&
        group.presets.every(isPreset),
    )
  );
}

function isShapePreset(value: unknown): value is ShapePreset {
  return (
    isRecord(value) &&
    hasPresetIdentity(value) &&
    isShape(value.shape) &&
    isShapeFill(value.fill) &&
    optional(value.stroke, isStroke) &&
    optional(value.sizeFraction, isPositiveNumber)
  );
}

function resolveThumbnails<T extends { thumbnailUrl?: string }>(
  groups: PresetGroup<T>[],
  manifestUrl: string,
): PresetGroup<T>[] {
  return groups.map((group) => ({
    ...group,
    presets: group.presets.map((preset) => {
      if (!preset.thumbnailUrl) return preset;
      const url = new URL(preset.thumbnailUrl, manifestUrl);
      if (!/^https?:$/.test(url.protocol)) throw new Error("Invalid preset thumbnail URL");
      return { ...preset, thumbnailUrl: url.href };
    }),
  }));
}
