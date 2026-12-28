import { EDITX_TEMPLATE_KIND, type EditxNativeDocument } from "../document-types";
import type { EditxArchiveAssetClassification, EditxArchiveAssetLocationV1 } from "./archive-types";

export interface TemplateArchiveImageDependency {
  readonly key: string;
  readonly classification: EditxArchiveAssetClassification;
  readonly source?: string;
  readonly sourceId?: string;
  readonly assetId?: string;
  readonly location: EditxArchiveAssetLocationV1;
}

export function templateArchiveImageDependencies(
  document: EditxNativeDocument,
): TemplateArchiveImageDependency[] {
  if (document.kind !== EDITX_TEMPLATE_KIND) return [];
  const result: TemplateArchiveImageDependency[] = [];
  const addAsset = (sourceId: string, assetId: string, location: EditxArchiveAssetLocationV1) => {
    result.push({
      key: `stable-reference\0${sourceId}\0${assetId}`,
      classification: "stable-reference",
      sourceId,
      assetId,
      location,
    });
  };
  const preview = document.metadata.preview;
  if (preview) addAsset(preview.sourceId, preview.assetId, { property: "metadata/preview" });
  if (document.schemaVersion !== 1) {
    document.variables.forEach((variable, index) => {
      if (variable.type !== "image") return;
      for (const field of ["defaultValue", "currentValue"] as const) {
        const reference = variable[field];
        if (reference)
          addAsset(reference.sourceId, reference.assetId, {
            property: `variables/${index}/${field}`,
          });
      }
    });
  }
  if (
    document.schemaVersion === 6 ||
    document.schemaVersion === 7 ||
    document.schemaVersion === 8 ||
    document.schemaVersion === 9
  ) {
    document.imageBindings.forEach((binding, index) => {
      const location = { property: `imageBindings/${index}/authoredSource` as const };
      const source = binding.authoredSource;
      if (source.type === "asset") addAsset(source.sourceId, source.assetId, location);
      else {
        const raw = source.type === "url" ? source.url : undefined;
        const classification = classify(raw);
        result.push({
          key: `${classification}\0${raw ?? ""}`,
          classification,
          source: raw,
          location,
        });
      }
    });
  }
  return result;
}

function classify(source: string | undefined): EditxArchiveAssetClassification {
  if (!source) return "unresolved";
  if (/^data:/i.test(source)) return "inline-data";
  if (/^blob:/i.test(source)) return "blob-url";
  if (/^(?:https?:)?\/\//i.test(source)) return "external-url";
  return "relative-or-opaque";
}
