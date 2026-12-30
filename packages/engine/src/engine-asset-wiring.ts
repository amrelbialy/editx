import type { EditxEngine } from "./editx-engine";
import type { ImageAssetResolver } from "./image-asset";
import { createImageDependencyReporter } from "./image-dependency-reporter";
import type { RendererAdapter } from "./render-adapter";
import type { TypefaceDefinition, TypefaceResolver } from "./typeface";
import { createTypefaceDependencyReporter } from "./typeface-dependencies";

export interface EngineAssetOptions {
  imageAssetResolver?: ImageAssetResolver;
  typefaceResolver?: TypefaceResolver;
  typefaces?: readonly TypefaceDefinition[];
}

/** Connects image, typeface, and asset-source registries to each other and the renderer. */
export function wireEngineAssets(
  engine: EditxEngine,
  renderer: RendererAdapter | null,
  invalidateThumbnails: () => void,
  opts?: EngineAssetOptions,
): void {
  const { asset, imageAsset, typeface } = engine;
  imageAsset._setDependencyReporter(createImageDependencyReporter(engine));
  typeface._setDependencyReporter(createTypefaceDependencyReporter(engine));
  if (opts?.imageAssetResolver) imageAsset.setResolver(opts.imageAssetResolver);
  imageAsset._setSourceResolver((sourceId) => asset._getImageResolver(sourceId));
  // Retry references that previously failed because their source was not registered yet.
  asset._setSourceAddedHandler(() => imageAsset.invalidate());
  for (const definition of opts?.typefaces ?? []) typeface.register(definition);
  if (opts?.typefaceResolver) typeface.setResolver(opts.typefaceResolver);
  if (renderer) {
    renderer.resolveImageAsset = (reference) => imageAsset.resolve(reference);
    imageAsset._setInvalidationHandler((reference) => {
      invalidateThumbnails();
      renderer.invalidateImageAsset?.(reference);
    });
    renderer.resolveTypeface = (reference, authoredFamily, onUnavailable) => {
      const family = typeface.getRenderFamily(reference, authoredFamily);
      if (onUnavailable) {
        const { status } = typeface.getState(reference);
        if (status === "loading" || status === "error") onUnavailable(status);
      }
      return family;
    };
  }
  typeface._setInvalidationHandler((reference) => {
    invalidateThumbnails();
    renderer?.invalidateTypeface?.(reference);
    engine.block?._refreshTypeface();
  });
}
