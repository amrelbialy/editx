import type { PresetCatalogSource } from "../template-editor.types";
import type {
  HostedCatalogTextPreset,
  HostedPresetCatalog,
  HostedPresetGroup,
  HostedShapePreset,
  HostedSimpleTextPreset,
} from "./hosted-preset.types";
import {
  isFiniteNumber,
  isPositiveNumber,
  isRecord,
  isShapeFill,
  isShapeSpec,
  isString,
  isStroke,
  optional,
} from "./hosted-preset-values";

/** Editx-hosted Text/Shapes catalog shared with the image editor; pinned to an exact version. */
export const DEFAULT_PRESET_CATALOG_SOURCE: PresetCatalogSource = {
  type: "remote",
  version: "2026.12.4",
  manifestUrl: "https://editxcatalog.blob.core.windows.net/presets/2026.12.4/manifest.json",
};

export function resolvePresetCatalogUrl(version: string, manifestUrl: string, base: string): URL {
  const url = new URL(manifestUrl, base);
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

/**
 * Parses a hosted preset manifest. The envelope must match exactly; individual
 * presets that fail validation are skipped so one bad entry never hides the catalog.
 */
export function parseHostedPresetCatalog(
  input: unknown,
  expectedVersion: string,
  manifestUrl: string,
): HostedPresetCatalog {
  if (!isRecord(input) || input.schemaVersion !== 2) {
    throw new Error("Unsupported preset catalog schema");
  }
  if (input.version !== expectedVersion) throw new Error("Preset catalog version mismatch");
  return {
    text: parseGroups<HostedCatalogTextPreset>(
      input.text,
      (preset) => isHostedFragmentPreset(preset) || isHostedSimpleTextPreset(preset),
      manifestUrl,
    )
      .map((group) => ({
        ...group,
        presets: group.presets.flatMap<HostedCatalogTextPreset>((preset) => {
          if (!("fragmentUrl" in preset)) return [preset];
          const fragmentUrl = resolveAssetUrl(preset.fragmentUrl, manifestUrl);
          const { id, label, thumbnailUrl, origin } = preset;
          return fragmentUrl ? [{ id, label, thumbnailUrl, origin, fragmentUrl }] : [];
        }),
      }))
      .filter((group) => group.presets.length > 0),
    shapes: parseGroups<HostedShapePreset>(input.shapes, isHostedShapePreset, manifestUrl),
  };
}

function isHostedFragmentPreset(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.label) &&
    optional(value.thumbnailUrl, isString) &&
    isString(value.fragmentUrl) &&
    value.fragmentUrl.trim() !== "" &&
    !("blocks" in value) &&
    !("composition" in value)
  );
}

function isHostedSimpleTextPreset(value: unknown): value is Omit<HostedSimpleTextPreset, "origin"> {
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.label) ||
    !optional(value.thumbnailUrl, isString) ||
    !Array.isArray(value.blocks) ||
    value.blocks.length !== 1 ||
    "composition" in value
  ) {
    return false;
  }
  const [block] = value.blocks;
  if (!isRecord(block) || !isString(block.text)) return false;
  const allowedFields = new Set([
    "text",
    "x",
    "y",
    "width",
    "height",
    "rotation",
    "fontSizeScale",
    "fontWeight",
  ]);
  if (Object.keys(block).some((key) => !allowedFields.has(key))) return false;
  const hasLayout = ["x", "y", "width", "height"].some((key) => key in block);
  return (
    (!hasLayout ||
      (isFiniteNumber(block.x) &&
        isFiniteNumber(block.y) &&
        isPositiveNumber(block.width) &&
        isPositiveNumber(block.height))) &&
    optional(block.rotation, isFiniteNumber) &&
    optional(block.fontSizeScale, isPositiveNumber) &&
    optional(block.fontWeight, isString)
  );
}

function isHostedShapePreset(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.label) &&
    optional(value.thumbnailUrl, isString) &&
    isShapeSpec(value.shape) &&
    isShapeFill(value.fill) &&
    optional(value.stroke, isStroke) &&
    optional(value.sizeFraction, isPositiveNumber)
  );
}

function parseGroups<T extends { origin: "hosted"; thumbnailUrl?: string }>(
  section: unknown,
  isPreset: (value: unknown) => boolean,
  manifestUrl: string,
): HostedPresetGroup<T>[] {
  if (!isRecord(section) || !Array.isArray(section.groups)) return [];
  return section.groups.flatMap((group: unknown) => {
    if (!isRecord(group) || !isString(group.id) || !isString(group.label)) return [];
    if (!Array.isArray(group.presets)) return [];
    const presets = group.presets.flatMap((preset: unknown) => {
      if (!isPreset(preset)) return [];
      const thumbnailUrl = resolveAssetUrl((preset as T).thumbnailUrl, manifestUrl);
      return [{ ...(preset as T), origin: "hosted" as const, thumbnailUrl }];
    });
    return presets.length > 0 ? [{ id: group.id, label: group.label, presets }] : [];
  });
}

function resolveAssetUrl(value: string | undefined, manifestUrl: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value, manifestUrl);
    return /^https?:$/.test(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
