import { imageAssetKey } from "./image-asset-key";

export interface ImageAssetReference {
  readonly sourceId: string;
  readonly assetId: string;
}

export type ResolvedImageAsset =
  | { readonly url: string }
  | {
      readonly bytes: Blob | ArrayBuffer | Uint8Array;
      readonly mimeType?: string;
    };

export type ImageAssetResolver = (
  reference: ImageAssetReference,
  signal: AbortSignal,
) => ResolvedImageAsset | Promise<ResolvedImageAsset>;

export type ImageAssetErrorCode =
  | "NO_RESOLVER"
  | "RESOLUTION_FAILED"
  | "INVALID_RESULT"
  | "DISPOSED";

export class ImageAssetError extends Error {
  constructor(
    readonly code: ImageAssetErrorCode,
    readonly reference: ImageAssetReference,
    message: string,
    readonly cause?: unknown,
  ) {
    super(`Cannot resolve image asset ${reference.sourceId}/${reference.assetId}: ${message}`);
    this.name = "ImageAssetError";
  }
}

export type ImageAssetState =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly url: string }
  | { readonly status: "error"; readonly error: ImageAssetError };

interface Entry {
  state: ImageAssetState;
  pending?: Promise<string>;
  controller?: AbortController;
  ownedUrl?: string;
  leases: number;
  invalidated?: boolean;
}

export interface ImageAssetLease {
  readonly url: string;
  release(): void;
}

export class ImageAssetAPI {
  #resolver?: ImageAssetResolver;
  #entries = new Map<string, Entry>();
  #disposed = false;
  #onInvalidate?: (reference?: ImageAssetReference) => void;
  #getDependencyReport?: (
    scope: import("./image-asset-dependencies").ImageAssetDependencyScope,
  ) => Promise<import("./image-asset-dependencies").ImageAssetDependencyReport>;

  /** @internal */
  _setInvalidationHandler(handler?: (reference?: ImageAssetReference) => void): void {
    this.#onInvalidate = handler;
  }

  /** @internal */
  _setDependencyReporter(
    reporter?: (
      scope: import("./image-asset-dependencies").ImageAssetDependencyScope,
    ) => Promise<import("./image-asset-dependencies").ImageAssetDependencyReport>,
  ): void {
    this.#getDependencyReport = reporter;
  }

  getDependencyReport(
    scope: import("./image-asset-dependencies").ImageAssetDependencyScope,
  ): Promise<import("./image-asset-dependencies").ImageAssetDependencyReport> {
    if (!this.#getDependencyReport) throw new Error("Image dependency reporting is unavailable");
    return this.#getDependencyReport(scope);
  }

  setResolver(resolver?: ImageAssetResolver): void {
    this.#assertActive({ sourceId: "", assetId: "" });
    if (resolver === this.#resolver) return;
    this.#resolver = resolver;
    this.invalidate();
  }

  getState(reference: ImageAssetReference): ImageAssetState {
    return this.#entries.get(keyOf(reference))?.state ?? { status: "idle" };
  }

  resolve(reference: ImageAssetReference): Promise<string> {
    this.#assertReference(reference);
    this.#assertActive(reference);
    const key = keyOf(reference);
    const current = this.#entries.get(key);
    if (current?.state.status === "ready") return Promise.resolve(current.state.url);
    if (current?.pending) return current.pending;
    const resolver = this.#resolver;
    if (!resolver)
      return Promise.reject(this.#fail(reference, "NO_RESOLVER", "no resolver configured"));

    const controller = new AbortController();
    const entry: Entry = { state: { status: "loading" }, controller, leases: 0 };
    const pending = Promise.resolve()
      .then(() => resolver(reference, controller.signal))
      .then((result) => this.#accept(reference, entry, result))
      .catch((cause: unknown) => {
        const error =
          cause instanceof ImageAssetError
            ? cause
            : new ImageAssetError(
                "RESOLUTION_FAILED",
                reference,
                cause instanceof Error ? cause.message : "resolver failed",
                cause,
              );
        if (this.#entries.get(key) === entry) {
          entry.pending = undefined;
          entry.controller = undefined;
          entry.state = { status: "error", error };
        }

        throw error;
      });
    entry.pending = pending;
    this.#entries.set(key, entry);
    return pending;
  }

  async _acquire(reference: ImageAssetReference): Promise<ImageAssetLease> {
    const url = await this.resolve(reference);
    const entry = this.#entries.get(keyOf(reference));
    if (!entry || entry.state.status !== "ready" || entry.state.url !== url) {
      throw new ImageAssetError("DISPOSED", reference, "resolution was invalidated");
    }
    entry.leases++;
    let released = false;
    return Object.freeze({
      url,
      release: () => {
        if (released) return;
        released = true;
        entry.leases--;
        if (entry.invalidated && entry.leases === 0) this.#releaseEntry(entry);
      },
    });
  }

  invalidate(reference?: ImageAssetReference): void {
    if (reference) {
      this.#drop(keyOf(reference));
      this.#onInvalidate?.(reference);
      return;
    }
    for (const key of [...this.#entries.keys()]) this.#drop(key);
    this.#onInvalidate?.();
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#onInvalidate = undefined;
    this.invalidate();
    this.#disposed = true;
    this.#resolver = undefined;
    this.#getDependencyReport = undefined;
  }

  #accept(reference: ImageAssetReference, entry: Entry, result: ResolvedImageAsset): string {
    if (this.#disposed || this.#entries.get(keyOf(reference)) !== entry) {
      throw new ImageAssetError("DISPOSED", reference, "resolution was invalidated");
    }
    if (!result || typeof result !== "object") {
      throw new ImageAssetError("INVALID_RESULT", reference, "resolver returned no URL or bytes");
    }
    let url: string;
    if ("url" in result && typeof result.url === "string" && result.url) {
      url = result.url;
    } else if ("bytes" in result) {
      const bytes = result.bytes instanceof Uint8Array ? result.bytes.slice().buffer : result.bytes;
      const blob =
        result.bytes instanceof Blob
          ? result.bytes
          : new Blob([bytes], { type: result.mimeType ?? "application/octet-stream" });
      url = URL.createObjectURL(blob);
      entry.ownedUrl = url;
    } else {
      throw new ImageAssetError("INVALID_RESULT", reference, "resolver returned no URL or bytes");
    }
    entry.pending = undefined;
    entry.controller = undefined;
    entry.state = { status: "ready", url };
    return url;
  }

  #drop(key: string): void {
    const entry = this.#entries.get(key);
    if (!entry) return;
    entry.controller?.abort();
    this.#entries.delete(key);
    entry.invalidated = true;
    if (entry.leases === 0) this.#releaseEntry(entry);
  }

  #releaseEntry(entry: Entry): void {
    if (!entry.ownedUrl) return;
    URL.revokeObjectURL(entry.ownedUrl);
    entry.ownedUrl = undefined;
  }

  #fail(
    reference: ImageAssetReference,
    code: ImageAssetErrorCode,
    message: string,
  ): ImageAssetError {
    const error = new ImageAssetError(code, reference, message);
    this.#entries.set(keyOf(reference), { state: { status: "error", error }, leases: 0 });
    return error;
  }

  #assertReference(reference: ImageAssetReference): void {
    if (!reference.sourceId || !reference.assetId) {
      throw new TypeError("Image asset sourceId and assetId must be non-empty");
    }
  }

  #assertActive(reference: ImageAssetReference): void {
    if (this.#disposed) throw new ImageAssetError("DISPOSED", reference, "API is disposed");
  }
}

function keyOf(reference: ImageAssetReference): string {
  return imageAssetKey(reference);
}
