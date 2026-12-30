import type { TypefaceDefinition } from "@editx/engine";
import { en } from "../i18n/en";
import type { TypefaceSource } from "../template-editor.types";

const id = "editx-typefaces";
const version = "2";
const manifestUrl = `https://editxcatalog.blob.core.windows.net/presets/typefaces/${version}/manifest.json`;
const pageSize = 40;

interface CatalogTypeface {
  definition: TypefaceDefinition;
  packageVersion: string;
}

let catalog: ReadonlyMap<string, CatalogTypeface> | undefined;

async function loadCatalog(signal: AbortSignal): Promise<ReadonlyMap<string, CatalogTypeface>> {
  if (catalog) return catalog;
  const response = await fetch(manifestUrl, { signal });
  if (!response.ok) throw new Error(`Typeface catalog request failed (HTTP ${response.status}).`);
  const manifest: unknown = await response.json();
  if (
    typeof manifest !== "object" ||
    manifest === null ||
    !("version" in manifest) ||
    manifest.version !== version ||
    !("typefaces" in manifest) ||
    !Array.isArray(manifest.typefaces)
  ) {
    throw new Error("Invalid typeface catalog manifest.");
  }
  const entries = new Map(
    manifest.typefaces.map((value: unknown) => {
      const entry = parseTypeface(value);
      return [entry.definition.id, entry] as const;
    }),
  );
  if (entries.size !== manifest.typefaces.length) {
    throw new Error("Duplicate typeface IDs in catalog.");
  }
  catalog = entries;
  return entries;
}

function parseTypeface(value: unknown): CatalogTypeface {
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !/^[a-z0-9-]+$/.test(value.id) ||
    !("family" in value) ||
    typeof value.family !== "string" ||
    !value.family.trim() ||
    !("packageVersion" in value) ||
    typeof value.packageVersion !== "string" ||
    !/^(5\.3\.0|6\.\d+\.\d+)$/.test(value.packageVersion) ||
    !("variants" in value) ||
    !Array.isArray(value.variants) ||
    value.variants.length === 0 ||
    new Set(value.variants).size !== value.variants.length
  ) {
    throw new Error("Invalid typeface in catalog.");
  }
  return {
    packageVersion: value.packageVersion,
    definition: {
      id: value.id,
      sourceId: id,
      family: value.family,
      faces: value.variants.map((variant: unknown) => {
        if (typeof variant !== "string" || !/^[1-9]00-(normal|italic)$/.test(variant)) {
          throw new Error(`Invalid face for "${value.family}" in typeface catalog.`);
        }
        return { id: variant, weight: variant.slice(0, 3), style: variant.slice(4) };
      }),
    },
  };
}

export const defaultTypefaceSource: TypefaceSource = {
  id,
  label: en.typefaces,
  async list({ query, cursor, signal }) {
    const entries = await loadCatalog(signal);
    const search = query?.trim().toLowerCase() ?? "";
    const matching = [...entries.values()]
      .map(({ definition }) => definition)
      .filter(({ family }) => family.toLowerCase().includes(search));
    const offset = cursor === undefined ? 0 : Number(cursor);
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Invalid typeface cursor.");
    const end = offset + pageSize;
    return {
      items: matching.slice(offset, end),
      nextCursor: end < matching.length ? String(end) : undefined,
    };
  },
  async resolve(reference, signal) {
    const entries = await loadCatalog(signal);
    const entry = entries.get(reference.typefaceId);
    if (!entry?.definition.faces.some(({ id }) => id === reference.faceId)) {
      throw new Error(`Unknown catalog face "${reference.typefaceId}/${reference.faceId}".`);
    }
    const { packageVersion } = entry;
    const font = entry.definition.id;
    const file = `latin-${reference.faceId}.woff2`;
    const url =
      packageVersion === "5.3.0"
        ? `https://cdn.jsdelivr.net/npm/@fontsource/${font}@${packageVersion}/files/${font}-${file}`
        : `https://cdn.jsdelivr.net/fontsource/fonts/${font}@${packageVersion}/${file}`;
    return { url };
  },
};

export const defaultTypefaceSources = [defaultTypefaceSource] as const;
