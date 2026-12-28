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
  if (
    document.schemaVersion === 6 ||
    document.schemaVersion === 7 ||
    document.schemaVersion === 8 ||
    document.schemaVersion === 9
  ) {
    document.imageBindings.forEach((binding, index) => {
      const usage = {
        property: `imageBindings/${index}/authoredSource`,
      } as const;
      if (binding.authoredSource.type === "asset")
        result = merge(result, binding.authoredSource, usage);
      else if (binding.authoredSource.type === "url")
        result = mergeUrl(result, binding.authoredSource.url, usage);
    });
  }

  function mergeUrl(
    dependencies: ImageAssetDependency[],
    url: string,
    usage: ImageAssetDependencyUsage,
  ): ImageAssetDependency[] {
    const existing = dependencies.find(
      (dependency) => dependency.type === "url" && dependency.url === url,
    );
    if (!existing)
      return [
        ...dependencies,
        Object.freeze({
          type: "url" as const,
          url,
          usages: Object.freeze([Object.freeze(usage)]),
        }),
      ];
    return dependencies.map((dependency) =>
      dependency === existing
        ? Object.freeze({
            ...dependency,
            usages: Object.freeze([...dependency.usages, Object.freeze(usage)]),
          })
        : dependency,
    );
  }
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
