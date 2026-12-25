import type { ImageAssetReference } from "./image-asset";

/** Length-prefixed tuples cannot collide when identities contain separators. */
export function tupleKey(...parts: readonly string[]): string {
  return parts.map((part) => `${part.length}:${part}`).join("");
}

export function imageAssetKey(reference: ImageAssetReference): string {
  return tupleKey(reference.sourceId, reference.assetId);
}
