import { type ArchivedFontInput, TypefaceArchive, typefaceDefinitionKey } from "./typeface-archive";
import { loadBrowserFontFace, referenceKey } from "./typeface-browser";
import type { TypefaceDependencyReport, TypefaceDependencyScope } from "./typeface-dependencies";
import { baseTypefaceLease, createTypefaceLease, typefaceErrorMessage } from "./typeface-lease";
import {
  type FontFaceLease,
  type FontFaceReference,
  type FontFaceState,
  freezeTypefaceDefinition,
  type ResolvedFontFace,
  type TypefaceDefinition,
  type TypefaceEntry,
  TypefaceError,
  type TypefaceErrorCode,
  type TypefaceFaceDefinition,
  type TypefaceResolver,
  validateTypefaceDefinition,
} from "./typeface-types";

export type * from "./typeface-types";
export { TypefaceError };
export class TypefaceAPI {
  #definitions = new Map<string, TypefaceDefinition>();
  #entries = new Map<string, TypefaceEntry>();
  #resolver?: TypefaceResolver;
  #archive = new TypefaceArchive();
  #disposed = false;
  #serial = TypefaceAPI.#nextSerial++;
  #onInvalidate?: (reference?: FontFaceReference) => void;
  #reporter?: (scope: TypefaceDependencyScope) => Promise<TypefaceDependencyReport>;
  static #nextSerial = 1;

  register(definition: TypefaceDefinition): void {
    this.#assertActive(emptyReference);
    validateTypefaceDefinition(definition);
    const key = typefaceDefinitionKey(definition.sourceId, definition.id);
    this.#definitions.set(key, freezeTypefaceDefinition(definition));
    this.invalidateTypeface(definition.sourceId, definition.id);
  }

  async _resolveForArchive(reference: FontFaceReference): Promise<{
    readonly bytes: Uint8Array;
    readonly embeddingPermission: "allowed" | "forbidden" | "unknown";
    readonly definition: TypefaceDefinition;
    readonly face: TypefaceFaceDefinition;
  }> {
    return this.#archive.resolve(
      reference,
      this.get(reference.sourceId, reference.typefaceId),
      this.#resolver,
      (code, message) => {
        throw new TypefaceError(code, reference, message);
      },
    );
  }
  _setArchiveResources(resources: readonly ArchivedFontInput[], notify = true): boolean {
    const replaced = this.#archive.replace(resources);
    if (!replaced && this.#entries.size === 0) return false;
    const handler = this.#onInvalidate;
    if (!notify) this.#onInvalidate = undefined;
    try {
      this.invalidate();
    } finally {
      this.#onInvalidate = handler;
    }
    return true;
  }
  unregister(sourceId: string, typefaceId: string): void {
    this.#definitions.delete(typefaceDefinitionKey(sourceId, typefaceId));
    this.invalidateTypeface(sourceId, typefaceId);
  }
  get(sourceId: string, typefaceId: string): TypefaceDefinition | undefined {
    return this.#definitions.get(typefaceDefinitionKey(sourceId, typefaceId));
  }
  list(): readonly TypefaceDefinition[] {
    return Object.freeze([...this.#definitions.values()]);
  }
  setResolver(resolver?: TypefaceResolver): void {
    this.#assertActive(emptyReference);
    if (resolver === this.#resolver) return;
    this.#resolver = resolver;
    this.invalidate();
  }
  getState(reference: FontFaceReference): FontFaceState {
    return this.#entries.get(referenceKey(reference))?.state ?? { status: "idle" };
  }
  getRenderFamily(reference: FontFaceReference, authoredFamily: string): string {
    const state = this.getState(reference);
    if (state.status === "loaded" || state.status === "fallback") return state.family;
    if (state.status === "idle") void this.#load(reference).catch(() => undefined);
    return authoredFamily;
  }
  async acquire(reference: FontFaceReference): Promise<FontFaceLease> {
    const lease = await this.#load(reference);
    const entry = this.#entries.get(referenceKey(reference));
    if (!entry || !["loaded", "fallback"].includes(entry.state.status)) {
      throw new TypefaceError("DISPOSED", reference, "resolution was invalidated");
    }
    return createTypefaceLease(entry, lease.family, lease.fallback, () => this.#release(entry));
  }
  getDependencyReport(scope: TypefaceDependencyScope): Promise<TypefaceDependencyReport> {
    if (!this.#reporter) throw new Error("Typeface dependency reporting is unavailable");
    return this.#reporter(scope);
  }
  invalidate(reference?: FontFaceReference): void {
    if (reference) this.#drop(referenceKey(reference));
    else for (const key of [...this.#entries.keys()]) this.#drop(key);
    this.#onInvalidate?.(reference);
  }
  dispose(): void {
    if (this.#disposed) return;
    this.invalidate();
    this.#disposed = true;
    this.#resolver = undefined;
    this.#definitions.clear();
    this.#archive.clear();
    this.#reporter = undefined;
    this.#onInvalidate = undefined;
  }
  _setInvalidationHandler(handler?: (reference?: FontFaceReference) => void): void {
    this.#onInvalidate = handler;
  }
  _setDependencyReporter(
    reporter?: (scope: TypefaceDependencyScope) => Promise<TypefaceDependencyReport>,
  ): void {
    this.#reporter = reporter;
  }
  #load(reference: FontFaceReference): Promise<FontFaceLease> {
    this.#assertReference(reference);
    this.#assertActive(reference);
    const key = referenceKey(reference);
    const current = this.#entries.get(key);
    if (current?.state.status === "loaded")
      return Promise.resolve(baseTypefaceLease(current.state.family, false));
    if (current?.state.status === "fallback")
      return Promise.resolve(baseTypefaceLease(current.state.family, true));
    if (current?.pending) return current.pending;
    const archived = this.#archive.get(reference);
    const definition = archived?.definition ?? this.get(reference.sourceId, reference.typefaceId);
    if (!definition)
      return Promise.reject(this.#fail(reference, "NO_DEFINITION", "not registered"));
    const face = definition.faces.find((candidate) => candidate.id === reference.faceId);
    if (!face) return Promise.reject(this.#fail(reference, "NO_FACE", "face is not registered"));
    const resolver = archived ? () => ({ bytes: archived.bytes }) : this.#resolver;
    if (!resolver)
      return Promise.reject(this.#fail(reference, "NO_RESOLVER", "no resolver configured"));
    const controller = new AbortController();
    const entry: TypefaceEntry = { state: { status: "loading" }, controller, leases: 0 };
    const pending = Promise.resolve()
      .then(() => resolver(reference, controller.signal, { purpose: "render" }))
      .then((result) => this.#accept(reference, definition, face, entry, result))
      .catch((cause: unknown) => {
        const error =
          cause instanceof TypefaceError
            ? cause
            : new TypefaceError("RESOLUTION_FAILED", reference, typefaceErrorMessage(cause), cause);
        if (this.#entries.get(key) === entry) {
          entry.pending = undefined;
          entry.controller = undefined;
          entry.state = { status: "error", error };
          this.#onInvalidate?.(reference);
        }
        throw error;
      });
    entry.pending = pending;
    this.#entries.set(key, entry);
    return pending;
  }
  async #accept(
    reference: FontFaceReference,
    definition: TypefaceDefinition,
    faceDefinition: TypefaceFaceDefinition,
    entry: TypefaceEntry,
    result: ResolvedFontFace,
  ): Promise<FontFaceLease> {
    if (this.#disposed || this.#entries.get(referenceKey(reference)) !== entry)
      throw new TypefaceError("DISPOSED", reference, "resolution was invalidated");
    if (result && "fallbackFamily" in result && result.fallbackFamily) {
      return this.#ready(reference, entry, result.fallbackFamily, true);
    }
    const loaded = await loadBrowserFontFace(
      this.#serial,
      reference,
      definition,
      faceDefinition,
      result,
    );
    if (this.#disposed || this.#entries.get(referenceKey(reference)) !== entry)
      throw new TypefaceError("DISPOSED", reference, "resolution was invalidated");
    entry.face = loaded.face;
    document.fonts.add(entry.face);
    return this.#ready(reference, entry, loaded.family, false);
  }
  #ready(
    reference: FontFaceReference,
    entry: TypefaceEntry,
    family: string,
    fallback: boolean,
  ): FontFaceLease {
    entry.pending = undefined;
    entry.controller = undefined;
    entry.state = fallback ? { status: "fallback", family } : { status: "loaded", family };
    this.#onInvalidate?.(reference);
    return baseTypefaceLease(family, fallback);
  }
  #fail(reference: FontFaceReference, code: TypefaceErrorCode, message: string): TypefaceError {
    const error = new TypefaceError(code, reference, message);
    this.#entries.set(referenceKey(reference), { state: { status: "error", error }, leases: 0 });
    return error;
  }
  #drop(key: string): void {
    const entry = this.#entries.get(key);
    if (!entry) return;
    entry.controller?.abort();
    this.#entries.delete(key);
    entry.invalidated = true;
    if (entry.leases === 0) this.#release(entry);
  }
  #release(entry: TypefaceEntry): void {
    if (entry.face && typeof document !== "undefined") document.fonts?.delete(entry.face);
    entry.face = undefined;
  }
  #assertReference(reference: FontFaceReference): void {
    if (!reference.sourceId || !reference.typefaceId || !reference.faceId)
      throw new TypeError("Font face sourceId, typefaceId, and faceId must be non-empty");
  }
  #assertActive(reference: FontFaceReference): void {
    if (this.#disposed) throw new TypefaceError("DISPOSED", reference, "API is disposed");
  }
  private invalidateTypeface(sourceId: string, typefaceId: string): void {
    for (const key of [...this.#entries.keys()]) {
      if (key.startsWith(`${sourceId}\0${typefaceId}\0`)) this.#drop(key);
    }
    this.#onInvalidate?.();
  }
}

const emptyReference = { sourceId: "", typefaceId: "", faceId: "" };
export function fontFaceKey(reference: FontFaceReference): string {
  return referenceKey(reference);
}
