import { referenceKey } from "./typeface-browser";
import type {
  FontFaceReference,
  TypefaceDefinition,
  TypefaceFaceDefinition,
  TypefaceResolver,
} from "./typeface-types";
import { freezeTypefaceDefinition } from "./typeface-types";

export interface ArchivedFontInput {
  readonly reference: FontFaceReference;
  readonly bytes: Uint8Array;
  readonly family: string;
  readonly weight: string;
  readonly style: string;
}

interface ArchivedFont {
  readonly bytes: Uint8Array;
  readonly definition: TypefaceDefinition;
}

export class TypefaceArchive {
  #resources = new Map<string, ArchivedFont>();

  get(reference: FontFaceReference): ArchivedFont | undefined {
    return this.#resources.get(referenceKey(reference));
  }

  clear(): void {
    this.#resources.clear();
  }

  replace(resources: readonly ArchivedFontInput[]): boolean {
    if (this.#resources.size === 0 && resources.length === 0) return false;
    const grouped = new Map<string, TypefaceDefinition>();
    for (const resource of resources) {
      const key = typefaceDefinitionKey(resource.reference.sourceId, resource.reference.typefaceId);
      const definition: TypefaceDefinition = grouped.get(key) ?? {
        sourceId: resource.reference.sourceId,
        id: resource.reference.typefaceId,
        family: resource.family,
        faces: [],
      };
      (definition.faces as TypefaceFaceDefinition[]).push({
        id: resource.reference.faceId,
        weight: resource.weight,
        style: resource.style,
      });
      grouped.set(key, definition);
    }
    this.#resources = new Map();
    for (const resource of resources) {
      const definition = grouped.get(
        typefaceDefinitionKey(resource.reference.sourceId, resource.reference.typefaceId),
      )!;
      this.#resources.set(referenceKey(resource.reference), {
        bytes: resource.bytes.slice(),
        definition: freezeTypefaceDefinition(definition),
      });
    }
    return true;
  }

  async resolve(
    reference: FontFaceReference,
    definition: TypefaceDefinition | undefined,
    resolver: TypefaceResolver | undefined,
    fail: (
      code: "NO_DEFINITION" | "NO_FACE" | "NO_RESOLVER" | "INVALID_RESULT",
      message: string,
    ) => never,
  ) {
    const archived = this.get(reference);
    const resolvedDefinition = archived?.definition ?? definition;
    if (!resolvedDefinition) return fail("NO_DEFINITION", "not registered");
    const face = resolvedDefinition.faces.find((candidate) => candidate.id === reference.faceId);
    if (!face) return fail("NO_FACE", "face is not registered");
    if (archived) return result(archived.bytes, "allowed", resolvedDefinition, face);
    if (!resolver) return fail("NO_RESOLVER", "no resolver configured");
    const resolved = await resolver(reference, new AbortController().signal, {
      purpose: "archive",
    });
    if (!resolved || !("bytes" in resolved))
      return fail("INVALID_RESULT", "archive resolver must return bytes");
    const bytes =
      resolved.bytes instanceof Uint8Array
        ? resolved.bytes.slice()
        : new Uint8Array(resolved.bytes.slice(0));
    return result(bytes, resolved.embeddingPermission ?? "unknown", resolvedDefinition, face);
  }
}

export function typefaceDefinitionKey(sourceId: string, typefaceId: string): string {
  return `${sourceId}\0${typefaceId}`;
}

function result(
  bytes: Uint8Array,
  embeddingPermission: "allowed" | "forbidden" | "unknown",
  definition: TypefaceDefinition,
  face: TypefaceFaceDefinition,
) {
  return { bytes: bytes.slice(), embeddingPermission, definition, face };
}
