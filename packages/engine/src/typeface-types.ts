export interface FontFaceReference {
  readonly sourceId: string;
  readonly typefaceId: string;
  readonly faceId: string;
}

export interface TypefaceFaceDefinition {
  readonly id: string;
  readonly weight: string;
  readonly style: string;
}

export interface TypefaceDefinition {
  readonly sourceId: string;
  readonly id: string;
  readonly family: string;
  readonly faces: readonly TypefaceFaceDefinition[];
}

export type ResolvedFontFace =
  | { readonly url: string }
  | {
      readonly bytes: ArrayBuffer | Uint8Array;
      readonly embeddingPermission?: "allowed" | "forbidden" | "unknown";
    }
  | { readonly fallbackFamily: string };

export type TypefaceResolver = (
  reference: FontFaceReference,
  signal: AbortSignal,
  context: { readonly purpose: "render" | "archive" },
) => ResolvedFontFace | Promise<ResolvedFontFace>;

export type TypefaceErrorCode =
  | "NO_DEFINITION"
  | "NO_FACE"
  | "NO_RESOLVER"
  | "RESOLUTION_FAILED"
  | "INVALID_RESULT"
  | "FONT_API_UNAVAILABLE"
  | "LOAD_FAILED"
  | "DISPOSED";

export class TypefaceError extends Error {
  constructor(
    readonly code: TypefaceErrorCode,
    readonly reference: FontFaceReference,
    message: string,
    readonly cause?: unknown,
  ) {
    super(
      `Cannot load font face ${reference.sourceId}/${reference.typefaceId}/${reference.faceId}: ${message}`,
    );
    this.name = "TypefaceError";
  }
}

export type FontFaceState =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "loaded"; readonly family: string }
  | { readonly status: "fallback"; readonly family: string }
  | { readonly status: "error"; readonly error: TypefaceError };

export interface FontFaceLease {
  readonly family: string;
  readonly fallback: boolean;
  release(): void;
}

export interface TypefaceEntry {
  state: FontFaceState;
  pending?: Promise<FontFaceLease>;
  controller?: AbortController;
  face?: FontFace;
  leases: number;
  invalidated?: boolean;
}

export function validateTypefaceDefinition(definition: TypefaceDefinition): void {
  if (!definition.sourceId || !definition.id || !definition.family)
    throw new TypeError("Typeface sourceId, id, and family must be non-empty");
  const ids = new Set<string>();
  for (const face of definition.faces) {
    if (!face.id || !face.weight || !face.style || ids.has(face.id))
      throw new TypeError("Typeface faces require unique non-empty id, weight, and style");
    ids.add(face.id);
  }
}

export function freezeTypefaceDefinition(definition: TypefaceDefinition): TypefaceDefinition {
  return Object.freeze({
    ...definition,
    faces: Object.freeze(definition.faces.map((face) => Object.freeze({ ...face }))),
  });
}
