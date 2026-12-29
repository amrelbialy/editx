import type { AssetAPI, ImageAssetSource } from "@editx/engine";
import type { AssetSource } from "../template-editor.types";

/**
 * Register the host's `assetSources` once at mount. Each registration delegates to the latest
 * prop definition with the same id, so re-rendered inline source objects keep working.
 */
export function registerHostAssetSources(
  asset: AssetAPI,
  getSources: () => readonly AssetSource[] | undefined,
): void {
  for (const initial of getSources() ?? []) {
    const current = () => getSources()?.find(({ id }) => id === initial.id) ?? initial;
    const source: ImageAssetSource = {
      kind: "image",
      id: initial.id,
      get label() {
        return current().label;
      },
      list: (request) => current().list(request),
      resolve: (reference, signal, context) => current().resolve(reference, signal, context),
      ...(initial.onUse && {
        onUse: (item, signal) => current().onUse?.(item, signal),
      }),
      ...(initial.upload && {
        upload: (file, signal) => {
          const latest = current();
          if (!latest.upload) throw new Error(`Asset source "${initial.id}" cannot upload.`);
          return latest.upload(file, signal);
        },
      }),
    };
    asset.addSource(source);
  }
}
