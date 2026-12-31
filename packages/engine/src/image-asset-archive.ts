import { imageAssetKey } from "./image-asset-key";
import type { ImageAssetReference, ImageAssetResolver } from "./image-asset-types";

export interface ArchivedImage {
  readonly bytes: Uint8Array;
  readonly mimeType: string;
}

export class ImageAssetArchive {
  #resources = new Map<string, ArchivedImage>();

  get(reference: ImageAssetReference): ArchivedImage | undefined {
    return this.#resources.get(imageAssetKey(reference));
  }

  replace(resources: ReadonlyMap<string, ArchivedImage>): boolean {
    if (this.#resources.size === 0 && resources.size === 0) return false;
    this.#resources = new Map(
      [...resources].map(([key, value]) => [
        key,
        { bytes: value.bytes.slice(), mimeType: value.mimeType },
      ]),
    );
    return true;
  }

  clear(): void {
    this.#resources.clear();
  }

  async resolve(
    reference: ImageAssetReference,
    resolver?: ImageAssetResolver,
    fail?: (message: string) => never,
  ): Promise<ArchivedImage> {
    const archived = this.get(reference);
    if (archived) return { bytes: archived.bytes.slice(), mimeType: archived.mimeType };
    if (!resolver) return fail?.("no resolver configured") ?? missing();
    const result = await resolver(reference, new AbortController().signal, {
      purpose: "archive",
    });
    if (!result || !("bytes" in result)) {
      return fail?.("archive resolver must return bytes") ?? missing();
    }
    const bytes =
      result.bytes instanceof Blob
        ? new Uint8Array(await result.bytes.arrayBuffer())
        : result.bytes instanceof Uint8Array
          ? result.bytes.slice()
          : new Uint8Array(result.bytes.slice(0));
    return { bytes, mimeType: result.mimeType ?? "application/octet-stream" };
  }
}

function missing(): never {
  throw new Error("Archive image resolver is unavailable");
}
