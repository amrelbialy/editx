import { EDITX_TEMPLATE_KIND, type EditxNativeDocument } from "../document-types";
import type { ImageAssetDependency, ImageAssetDependencyUsage } from "../image-asset-dependencies";
import { imageAssetKey } from "../image-asset-key";

export function addTemplateImageDependencies(
  document: EditxNativeDocument,
  dependencies: ImageAssetDependency[],
): ImageAssetDependency[] {
  if (document.kind !== EDITX_TEMPLATE_KIND || document.schemaVersion === 1) {
    return dependencies;
  }
  let result = dependencies;
  document.variables.forEach((variable, index) => {
    if (variable.type !== "image") return;
    for (const field of ["defaultValue", "currentValue"] as const) {
      const reference = variable[field];
      if (!reference) continue;
      result = merge(result, reference, {
        property: `variables/${index}/${field}`,
      });
    }
  });
  return result;
}

function merge(
  dependencies: ImageAssetDependency[],
  reference: { readonly sourceId: string; readonly assetId: string },
  usage: ImageAssetDependencyUsage,
): ImageAssetDependency[] {
  const key = imageAssetKey(reference);
  const existing = dependencies.find(
    (dependency) => dependency.type === "asset" && imageAssetKey(dependency.reference) === key,
  );
  if (!existing) {
    return [
      ...dependencies,
      Object.freeze({
        type: "asset",
        reference: Object.freeze({ ...reference }),
        usages: Object.freeze([Object.freeze(usage)]),
      }),
    ];
  }
  return dependencies.map((dependency) =>
    dependency === existing
      ? Object.freeze({
          ...dependency,
          usages: Object.freeze([...dependency.usages, Object.freeze(usage)]),
        })
      : dependency,
  );
}
