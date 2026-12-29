import type { PresetGroup, ShapePreset, TextCatalogPreset, TextPreset } from "./preset.types";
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

export const PRESET_CATALOG_SCHEMA_VERSION = 2;

export interface PresetCatalogDocument {
  schemaVersion: 2;
  version: string;
  text: { groups: PresetGroup<TextCatalogPreset>[] };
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
  const isCatalogText = (value: unknown): value is TextCatalogPreset =>
    isRecord(value) && "fragmentUrl" in value
      ? hasPresetIdentity(value) &&
        isString(value.fragmentUrl) &&
        value.fragmentUrl.trim() !== "" &&
        !("blocks" in value) &&
        !("composition" in value)
      : isSimpleTextPreset(value);
  if (!isRecord(input.text) || !isGroups(input.text.groups, isCatalogText)) {
    throw new Error("Invalid text preset catalog groups");
  }
  if (!isRecord(input.shapes) || !isGroups(input.shapes.groups, isShapePreset)) {
    throw new Error("Invalid shape preset catalog groups");
  }
  return {
    schemaVersion: PRESET_CATALOG_SCHEMA_VERSION,
    version: expectedVersion,
    text: {
      groups: resolveThumbnails(input.text.groups, manifestUrl).map((group) => ({
        ...group,
        presets: group.presets.map((preset) =>
          "fragmentUrl" in preset
            ? {
                id: preset.id,
                label: preset.label,
                ...(preset.thumbnailUrl !== undefined ? { thumbnailUrl: preset.thumbnailUrl } : {}),
                fragmentUrl: resolveAsset(preset.fragmentUrl, manifestUrl, "fragment"),
              }
            : preset,
        ),
      })),
    },
    shapes: { groups: resolveThumbnails(input.shapes.groups, manifestUrl) },
  };
}

function isSimpleTextPreset(value: unknown): value is TextPreset {
  return (
    isTextPreset(value) &&
    value.blocks.length === 1 &&
    value.composition === undefined &&
    value.blocks.every(
      (block) =>
        block.runOverrides === undefined &&
        block.curve === undefined &&
        block.fillGradient === undefined &&
        block.backgroundBox === undefined &&
        block.textStrokeColor === undefined &&
        block.textStrokeWidth === undefined &&
        block.textShadowColor === undefined &&
        block.textShadowBlur === undefined &&
        block.textShadowOffsetX === undefined &&
        block.textShadowOffsetY === undefined &&
        block.backgroundColor === undefined &&
        block.backgroundOpacity === undefined &&
        block.backgroundCornerRadius === undefined &&
        block.backgroundPadding === undefined,
    )
  );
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
      return {
        ...preset,
        thumbnailUrl: resolveAsset(preset.thumbnailUrl, manifestUrl, "thumbnail"),
      };
    }),
  }));
}

function resolveAsset(value: string, manifestUrl: string, kind: string): string {
  const url = new URL(value, manifestUrl);
  if (!/^https?:$/.test(url.protocol)) throw new Error(`Invalid preset ${kind} URL`);
  return url.href;
}
