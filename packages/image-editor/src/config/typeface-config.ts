import type {
  EditxEngine,
  FontFaceReference,
  TypefaceDefinition,
  TypefaceResolver,
} from "@editx/engine";
import type { ImageEditorConfig } from "./config.types";

export interface ValidatedTypefaceConfig {
  definitions: readonly TypefaceDefinition[];
  resolver?: TypefaceResolver;
}

const installedDefinitionKeys = new WeakMap<EditxEngine, readonly string[]>();

export function validateTypefaceConfig(config?: ImageEditorConfig): ValidatedTypefaceConfig {
  const provider = config?.typefaceProvider;
  const definitions = provider?.definitions ?? [];
  const definitionKeys = new Set<string>();
  const faceKeys = new Set<string>();

  for (const definition of definitions) {
    requireText(definition.sourceId, "Typeface sourceId");
    requireText(definition.id, "Typeface id");
    requireText(definition.family, "Typeface family");
    const key = definitionKey(definition.sourceId, definition.id);
    if (definitionKeys.has(key)) {
      throw new TypeError(`Duplicate typeface definition: ${definition.sourceId}/${definition.id}`);
    }
    definitionKeys.add(key);

    const ids = new Set<string>();
    for (const face of definition.faces) {
      requireText(face.id, "Typeface face id");
      requireText(face.weight, "Typeface face weight");
      requireText(face.style, "Typeface face style");
      if (ids.has(face.id)) {
        throw new TypeError(
          `Duplicate typeface face: ${definition.sourceId}/${definition.id}/${face.id}`,
        );
      }
      ids.add(face.id);
      faceKeys.add(referenceKey({ ...definitionToReference(definition), faceId: face.id }));
    }
  }

  if (provider && typeof provider.resolver !== "function") {
    throw new TypeError("typefaceProvider.resolver must be a function");
  }

  const pickerKeys = new Set<string>();
  for (const reference of config?.text?.fontFaces ?? []) {
    validateReference(reference, "text.fontFaces", faceKeys);
    const key = referenceKey(reference);
    if (pickerKeys.has(key))
      throw new TypeError(`Duplicate font face reference: ${display(reference)}`);
    pickerKeys.add(key);
  }
  if (config?.text?.defaultFontFace) {
    validateReference(config.text.defaultFontFace, "text.defaultFontFace", faceKeys);
  }

  return { definitions, resolver: provider?.resolver };
}

export function replaceEngineTypefaces(
  engine: EditxEngine,
  validated: ValidatedTypefaceConfig,
): void {
  for (const key of installedDefinitionKeys.get(engine) ?? []) {
    const [sourceId, typefaceId] = key.split("\0");
    engine.typeface.unregister(sourceId, typefaceId);
  }
  for (const definition of validated.definitions) engine.typeface.register(definition);
  engine.typeface.setResolver(validated.resolver);
  installedDefinitionKeys.set(
    engine,
    validated.definitions.map((definition) => definitionKey(definition.sourceId, definition.id)),
  );
}

export function fontFaceReferencesEqual(a?: FontFaceReference, b?: FontFaceReference): boolean {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.sourceId === b.sourceId &&
      a.typefaceId === b.typefaceId &&
      a.faceId === b.faceId)
  );
}

export function referenceKey(reference: FontFaceReference): string {
  return `${reference.sourceId}\0${reference.typefaceId}\0${reference.faceId}`;
}

function validateReference(
  reference: FontFaceReference,
  field: string,
  knownFaces: ReadonlySet<string>,
): void {
  requireText(reference.sourceId, `${field} sourceId`);
  requireText(reference.typefaceId, `${field} typefaceId`);
  requireText(reference.faceId, `${field} faceId`);
  if (!knownFaces.has(referenceKey(reference))) {
    throw new TypeError(`Unknown ${field} reference: ${display(reference)}`);
  }
}

function requireText(value: string, field: string): void {
  if (!value) throw new TypeError(`${field} must be non-empty`);
}

function definitionKey(sourceId: string, typefaceId: string): string {
  return `${sourceId}\0${typefaceId}`;
}

function definitionToReference(definition: TypefaceDefinition) {
  return { sourceId: definition.sourceId, typefaceId: definition.id };
}

function display(reference: FontFaceReference): string {
  return `${reference.sourceId}/${reference.typefaceId}/${reference.faceId}`;
}
