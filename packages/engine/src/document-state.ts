import { createDocumentId } from "./document-id";
import { type DocumentProperties, EDITX_DOCUMENT_KIND } from "./document-types";
import type { EngineCore } from "./engine-core";
import type { TemplateImageBinding } from "./image-binding-types";
import type { ImagePlaceholder } from "./image-placeholder-types";
import type { TemplateInlineTextBinding } from "./inline-text-binding-types";
import type { TemplatePropertyBinding } from "./property-binding-types";
import type { TemplateBinding } from "./template-binding-types";
import type { TemplateVariable } from "./template-variable-types";

export interface DocumentPersistedState {
  readonly properties: DocumentProperties;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly inlineTextBindings: readonly TemplateInlineTextBinding[];
  readonly propertyBindings: readonly TemplatePropertyBinding[];
  readonly imageBindings: readonly TemplateImageBinding[];
  readonly imagePlaceholders: readonly ImagePlaceholder[];
}

export interface DocumentState extends DocumentPersistedState {
  readonly id: string;
  readonly rootSceneId: number | null;
}

const states = new WeakMap<EngineCore, DocumentState>();
const observers = new WeakMap<EngineCore, Set<() => void>>();

export function observeDocumentState(engine: EngineCore, callback: () => void): () => void {
  const listeners = observers.get(engine) ?? new Set<() => void>();
  observers.set(engine, listeners);
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function initializeDocumentState(engine: EngineCore): void {
  resetDocumentState(engine, null);
}

export function getDocumentState(engine: EngineCore): DocumentState {
  const state = states.get(engine);
  if (!state) throw new Error("Document state has not been initialized");
  return state;
}

export function getDocumentRootSceneId(engine: EngineCore): number | null {
  const rootSceneId = getDocumentState(engine).rootSceneId;
  if (rootSceneId === null) return null;
  return engine._getBlockStore().get(rootSceneId)?.type === "scene" ? rootSceneId : null;
}

export function replaceDocumentState(
  engine: EngineCore,
  id: string,
  properties: DocumentProperties,
  rootSceneId: number | null,
  variables: readonly TemplateVariable[] = Object.freeze([]),
  bindings: readonly TemplateBinding[] = Object.freeze([]),
  inlineTextBindings: readonly TemplateInlineTextBinding[] = Object.freeze([]),
  propertyBindings: readonly TemplatePropertyBinding[] = Object.freeze([]),
  imageBindings: readonly TemplateImageBinding[] = Object.freeze([]),
  imagePlaceholders: readonly ImagePlaceholder[] = Object.freeze([]),
): void {
  states.set(
    engine,
    Object.freeze({
      id,
      properties,
      rootSceneId,
      variables,
      bindings,
      inlineTextBindings,
      propertyBindings,
      imageBindings,
      imagePlaceholders,
    }),
  );
  for (const callback of observers.get(engine) ?? []) callback();
}

export function resetDocumentState(engine: EngineCore, rootSceneId: number | null): void {
  replaceDocumentState(
    engine,
    createDocumentId(),
    Object.freeze({ kind: EDITX_DOCUMENT_KIND, metadata: Object.freeze({}) }),
    rootSceneId,
    Object.freeze([]),
    Object.freeze([]),
    Object.freeze([]),
    Object.freeze([]),
    Object.freeze([]),
    Object.freeze([]),
  );
}

export function setDocumentRootSceneId(engine: EngineCore, rootSceneId: number | null): void {
  const state = getDocumentState(engine);
  replaceDocumentState(
    engine,
    state.id,
    state.properties,
    rootSceneId,
    state.variables,
    state.bindings,
    state.inlineTextBindings,
    state.propertyBindings,
    state.imageBindings,
    state.imagePlaceholders,
  );
}

export function setDocumentProperties(engine: EngineCore, properties: DocumentProperties): void {
  const state = getDocumentState(engine);
  replaceDocumentState(
    engine,
    state.id,
    properties,
    state.rootSceneId,
    state.variables,
    state.bindings,
    state.inlineTextBindings,
    state.propertyBindings,
    state.imageBindings,
    state.imagePlaceholders,
  );
}

export function setDocumentPersistedState(
  engine: EngineCore,
  persisted: DocumentPersistedState,
): void {
  const state = getDocumentState(engine);
  replaceDocumentState(
    engine,
    state.id,
    persisted.properties,
    state.rootSceneId,
    persisted.variables,
    persisted.bindings,
    persisted.inlineTextBindings,
    persisted.propertyBindings,
    persisted.imageBindings,
    persisted.imagePlaceholders,
  );
}

export function setTemplateVariables(
  engine: EngineCore,
  variables: readonly TemplateVariable[],
): void {
  const state = getDocumentState(engine);
  replaceDocumentState(
    engine,
    state.id,
    state.properties,
    state.rootSceneId,
    variables,
    state.bindings,
    state.inlineTextBindings,
    state.propertyBindings,
    state.imageBindings,
    state.imagePlaceholders,
  );
}

export function setTemplateBindings(
  engine: EngineCore,
  bindings: readonly TemplateBinding[],
): void {
  const state = getDocumentState(engine);
  replaceDocumentState(
    engine,
    state.id,
    state.properties,
    state.rootSceneId,
    state.variables,
    bindings,
    state.inlineTextBindings,
    state.propertyBindings,
    state.imageBindings,
    state.imagePlaceholders,
  );
}
