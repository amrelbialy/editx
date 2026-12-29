import type { ImageAssetResolver } from "../image-asset-types";
import {
  AssetError,
  type AssetListRequest,
  type AssetListResult,
  type AssetSource,
  type AssetSourceKind,
  type AssetSourceOfKind,
  type ImageAssetItem,
} from "./asset-types";

const SOURCE_KINDS: ReadonlySet<string> = new Set<AssetSourceKind>(["image"]);

/**
 * Registry of asset sources. Registration and queries only — editors decide where sources
 * appear and apply selected assets through their own undoable commands.
 */
export class AssetAPI {
  #sources = new Map<string, AssetSource>();
  #listeners = new Set<() => void>();
  #onSourceAdded?: (source: AssetSource) => void;
  #disposed = false;

  addSource(source: AssetSource): void {
    this.#assertActive();
    if (!source || typeof source.id !== "string" || !source.id.trim()) {
      throw new AssetError("INVALID_SOURCE", "Asset source id must be a non-empty string.");
    }
    if (!SOURCE_KINDS.has(source.kind)) {
      throw new AssetError(
        "INVALID_SOURCE",
        `Asset source "${source.id}" has unsupported kind "${String(source.kind)}".`,
      );
    }
    if (this.#sources.has(source.id)) {
      throw new AssetError("DUPLICATE_SOURCE", `Asset source "${source.id}" already exists.`);
    }
    this.#sources.set(source.id, source);
    this.#onSourceAdded?.(source);
    this.#notify();
  }

  removeSource(id: string): boolean {
    this.#assertActive();
    if (!this.#sources.delete(id)) return false;
    this.#notify();
    return true;
  }

  getSource(id: string): AssetSource | undefined {
    return this.#sources.get(id);
  }

  getSources(): readonly AssetSource[];
  getSources<K extends AssetSourceKind>(kind: K): readonly AssetSourceOfKind<K>[];
  getSources(kind?: AssetSourceKind): readonly AssetSource[] {
    const sources = [...this.#sources.values()];
    return kind ? sources.filter((source) => source.kind === kind) : sources;
  }

  async list(
    sourceId: string,
    request: AssetListRequest,
  ): Promise<AssetListResult<ImageAssetItem>> {
    this.#assertActive();
    const source = this.#sources.get(sourceId);
    if (!source) throw new AssetError("UNKNOWN_SOURCE", `Unknown asset source "${sourceId}".`);
    return source.list(request);
  }

  /** Subscribe to source registration changes. Returns an unsubscribe function. */
  onSourcesChanged(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** @internal */
  _getImageResolver(sourceId: string): ImageAssetResolver | undefined {
    const source = this.#sources.get(sourceId);
    return source?.kind === "image" ? source.resolve.bind(source) : undefined;
  }

  /** @internal */
  _setSourceAddedHandler(handler?: (source: AssetSource) => void): void {
    this.#onSourceAdded = handler;
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#sources.clear();
    this.#listeners.clear();
    this.#onSourceAdded = undefined;
  }

  #notify(): void {
    for (const listener of [...this.#listeners]) listener();
  }

  #assertActive(): void {
    if (this.#disposed) throw new AssetError("DISPOSED", "Asset API is disposed.");
  }
}
