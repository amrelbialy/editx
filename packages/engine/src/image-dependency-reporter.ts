import { getDocumentRootSceneId, getDocumentState } from "./document-state";
import type { EngineCore } from "./engine-core";
import {
  addTemplateStateImageDependencies,
  collectImageDependencies,
  ImageAssetDependencyError,
  type ImageAssetDependencyReport,
  type ImageAssetDependencyResult,
  type ImageAssetDependencyScope,
  type ImageAssetMissingDependency,
} from "./image-asset-dependencies";
import { probeImageUrl } from "./image-dependency-probe";
import { captureRasterExport } from "./raster-export-snapshot";

export function createImageDependencyReporter(
  engine: EngineCore,
): (scope: ImageAssetDependencyScope) => Promise<ImageAssetDependencyReport> {
  return async (scope) => {
    const sceneId = getDocumentRootSceneId(engine);
    const roots =
      scope.type === "document"
        ? sceneId === null
          ? noDocument()
          : [sceneId]
        : scope.type === "pages"
          ? [...scope.pageIds]
          : [scope.blockId];
    const store = engine._getBlockStore();
    let dependencies = collectImageDependencies(
      captureRasterExport(roots, (id) => store.get(id)).blocks.values(),
    );
    if (scope.type === "document")
      dependencies = addTemplateStateImageDependencies(dependencies, getDocumentState(engine));
    const results = await Promise.all(
      dependencies.map(async (dependency): Promise<ImageAssetDependencyResult> => {
        let url: string;
        let release: (() => void) | undefined;
        try {
          if (dependency.type === "asset") {
            try {
              const lease = await engine.imageAsset._acquire(dependency.reference);
              url = lease.url;
              release = lease.release;
            } catch (cause) {
              return missing(
                dependency,
                new ImageAssetDependencyError(
                  "RESOLUTION_FAILED",
                  dependency,
                  cause instanceof Error ? cause.message : "resolution failed",
                  cause,
                ),
              );
            }
          } else url = dependency.url;
          try {
            await probeImageUrl(url);
          } catch (cause) {
            return missing(
              dependency,
              new ImageAssetDependencyError(
                "DECODE_FAILED",
                dependency,
                cause instanceof Error ? cause.message : "decode failed",
                cause,
              ),
            );
          }
          return Object.freeze({ status: "used" as const, dependency });
        } finally {
          release?.();
        }
      }),
    );
    const used = results
      .filter((result) => result.status === "used")
      .map((result) => result.dependency);
    const missingDependencies = results.filter(
      (result): result is ImageAssetMissingDependency => result.status === "missing",
    );
    return Object.freeze({
      dependencies: Object.freeze(dependencies),
      results: Object.freeze(results),
      used: Object.freeze(used),
      missing: Object.freeze(missingDependencies),
    });
  };
}

function missing(
  dependency: ImageAssetMissingDependency["dependency"],
  error: ImageAssetDependencyError,
): ImageAssetMissingDependency {
  return Object.freeze({ status: "missing", dependency, error });
}

function noDocument(): never {
  throw new Error("Cannot report image dependencies: no active document");
}
