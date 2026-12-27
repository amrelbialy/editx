import type { TextRun } from "../block";
import { FILL_IMAGE_SRC, FONT_FAMILY, IMAGE_SRC, TEXT_RUNS } from "../block/property-keys";
import { EDITX_TEMPLATE_KIND, type EditxNativeDocument } from "../document-types";
import type {
  EditxArchiveAssetClassification,
  EditxArchiveAssetDependencyV1,
  EditxArchiveAssetLocationV1,
  EditxArchiveAssetsManifestV1,
  EditxArchiveFontDependencyV1,
  EditxArchiveFontLocationV1,
  EditxArchiveFontsManifestV1,
} from "./archive-types";
import { collectDocumentTypefaceDependencies } from "./template-font-dependencies";

const encoder = new TextEncoder();

function opaqueAssetId(key: string): string {
  let hash = 0x811c9dc5;
  for (const byte of encoder.encode(key)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return `asset-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function classify(source: string | undefined): EditxArchiveAssetClassification {
  if (!source) return "unresolved";
  if (/^data:/i.test(source)) return "inline-data";
  if (/^blob:/i.test(source)) return "blob-url";
  if (/^(?:https?:)?\/\//i.test(source)) return "external-url";
  return "relative-or-opaque";
}

export function collectArchiveAssets(document: EditxNativeDocument): EditxArchiveAssetsManifestV1 {
  const grouped = new Map<
    string,
    {
      classification: EditxArchiveAssetClassification;
      source?: string;
      sourceId?: string;
      assetId?: string;
      locations: EditxArchiveAssetLocationV1[];
    }
  >();

  const add = (
    blockId: number,
    property: EditxArchiveAssetLocationV1["property"],
    raw: unknown,
  ) => {
    const source = typeof raw === "string" && raw.length > 0 ? raw : undefined;
    const classification = classify(source);
    const key = `${classification}\0${source ?? ""}`;
    const group = grouped.get(key) ?? { classification, source, locations: [] };
    group.locations.push({ blockId, property });
    grouped.set(key, group);
  };

  for (const block of document.scene.blocks) {
    if (block.type === "image" || block.type === "page") {
      add(block.id, IMAGE_SRC, block.properties[IMAGE_SRC]);
    }
    if (block.type === "fill" && block.kind === "image") {
      add(block.id, FILL_IMAGE_SRC, block.properties[FILL_IMAGE_SRC]);
    }
  }
  if (document.kind === EDITX_TEMPLATE_KIND && document.metadata.preview) {
    const { sourceId, assetId } = document.metadata.preview;
    const key = `stable-reference\0${sourceId}\0${assetId}`;
    const group = grouped.get(key) ?? {
      classification: "stable-reference" as const,
      sourceId,
      assetId,
      locations: [],
    };
    group.locations.push({ property: "metadata/preview" });
    grouped.set(key, group);
  }
  if (document.kind === EDITX_TEMPLATE_KIND && document.schemaVersion !== 1) {
    document.variables.forEach((variable, index) => {
      if (variable.type !== "image") return;
      for (const field of ["defaultValue", "currentValue"] as const) {
        const reference = variable[field];
        if (!reference) continue;
        const key = `stable-reference\0${reference.sourceId}\0${reference.assetId}`;
        const group = grouped.get(key) ?? {
          classification: "stable-reference" as const,
          sourceId: reference.sourceId,
          assetId: reference.assetId,
          locations: [],
        };
        group.locations.push({
          property: `variables/${index}/${field}` as
            | `variables/${number}/defaultValue`
            | `variables/${number}/currentValue`,
        });
        grouped.set(key, group);
      }
    });
  }

  const dependencies: EditxArchiveAssetDependencyV1[] = [];
  const ids = new Set<string>();
  for (const [key, group] of grouped) {
    const stem = opaqueAssetId(key);
    let id = stem;
    for (let suffix = 2; ids.has(id); suffix++) id = `${stem}-${suffix}`;
    ids.add(id);
    const base = {
      id,
      type: "image" as const,
      locations: group.locations,
    };
    if (group.classification === "stable-reference") {
      dependencies.push({
        ...base,
        classification: "stable-reference",
        sourceId: group.sourceId!,
        assetId: group.assetId!,
      });
      continue;
    }
    if (group.classification === "inline-data" || group.classification === "unresolved") {
      dependencies.push({ ...base, classification: group.classification });
    } else {
      dependencies.push({
        ...base,
        classification: group.classification,
        source: group.source!,
      });
    }
  }
  return { kind: "editx-assets-manifest", schemaVersion: 1, dependencies };
}

function normalizedFamily(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export function collectArchiveFonts(document: EditxNativeDocument): EditxArchiveFontsManifestV1 {
  const grouped = new Map<
    string,
    {
      family: string | null;
      implicit: boolean;
      locations: EditxArchiveFontLocationV1[];
      sourceId?: string;
      typefaceId?: string;
      faceId?: string;
    }
  >();
  const add = (family: string | null, implicit: boolean, location: EditxArchiveFontLocationV1) => {
    const key = `${implicit ? "implicit" : "explicit"}\0${family ?? ""}`;
    const group = grouped.get(key) ?? { family, implicit, locations: [] };
    group.locations.push(location);
    grouped.set(key, group);
  };

  for (const block of document.scene.blocks) {
    if (block.type !== "text") continue;
    const persisted = Object.getOwnPropertyDescriptor(block.properties, FONT_FAMILY) !== undefined;
    const fallback = normalizedFamily(block.properties[FONT_FAMILY]);
    if (persisted) add(fallback, false, { blockId: block.id, property: FONT_FAMILY });

    const runs = block.properties[TEXT_RUNS] as readonly TextRun[] | undefined;
    if (!runs || runs.length === 0) {
      add(fallback, true, {
        blockId: block.id,
        property: "text/runs.style.fontFamily",
        runIndex: null,
      });
      continue;
    }
    runs.forEach((run, runIndex) => {
      const explicit = normalizedFamily(run.style.fontFamily);
      add(explicit ?? fallback, explicit === null, {
        blockId: block.id,
        property: "text/runs.style.fontFamily",
        runIndex,
      });
    });
  }
  if (document.kind === EDITX_TEMPLATE_KIND && document.schemaVersion !== 1) {
    document.variables.forEach((variable, index) => {
      if (variable.type !== "rich-text") return;
      for (const field of ["defaultValue", "currentValue"] as const) {
        variable[field]?.forEach((run, runIndex) => {
          const family = normalizedFamily(run.style.fontFamily) ?? "Arial";
          const face = run.style.fontFace;
          const location = {
            property: `variables/${index}/${field}.style.fontFamily` as const,
            runIndex,
          };
          if (!face) {
            add(family, false, location);
            return;
          }
          const key = `exact\0${face.sourceId}\0${face.typefaceId}\0${face.faceId}`;
          const group = grouped.get(key) ?? {
            family,
            implicit: false,
            locations: [],
            ...face,
          };
          group.locations.push(location);
          grouped.set(key, group);
        });
      }
    });
  }
  for (const dependency of collectDocumentTypefaceDependencies(document)) {
    for (const usage of dependency.usages) {
      if (!("property" in usage) || !isBindingFontLocation(usage.property)) continue;
      const location = { property: usage.property, runIndex: usage.runIndex };
      if (dependency.type === "legacy") {
        add(dependency.family, false, location);
        continue;
      }
      const { sourceId, typefaceId, faceId } = dependency.reference;
      const key = `exact\0${sourceId}\0${typefaceId}\0${faceId}`;
      const group = grouped.get(key) ?? {
        family: dependency.family,
        implicit: false,
        locations: [],
        sourceId,
        typefaceId,
        faceId,
      };
      group.locations.push(location);
      grouped.set(key, group);
    }
  }

  const dependencies: EditxArchiveFontDependencyV1[] = [];
  for (const group of grouped.values()) {
    dependencies.push({ ...group, resolution: "unresolved" });
  }
  return { kind: "editx-fonts-manifest", schemaVersion: 1, dependencies };
}

function isBindingFontLocation(
  property: string,
): property is
  | `bindings/${number}/stylePattern/${number}.style.fontFamily`
  | `inlineTextBindings/${number}/source/${number}.style.fontFamily`
  | `inlineTextBindings/${number}/source/${number}/stylePattern/${number}.style.fontFamily` {
  return property.startsWith("bindings/") || property.startsWith("inlineTextBindings/");
}
