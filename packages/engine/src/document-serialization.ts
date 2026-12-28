import { prepareDocumentLoad } from "./document-migration";
import type { DocumentResourceBundle } from "./document-resources";
import { getDocumentRootSceneId, getDocumentState } from "./document-state";
import {
  EDITX_DOCUMENT_KIND,
  EDITX_DOCUMENT_SCHEMA_VERSION,
  EDITX_TEMPLATE_SCHEMA_VERSION,
  type EditxNativeDocument,
} from "./document-types";
import type { EngineCore } from "./engine-core";
import { collectSceneBlocks, loadPreparedDocument } from "./scene-serialization";

export function saveDocumentToString(engine: EngineCore): string {
  const state = getDocumentState(engine);
  const scene = {
    rootSceneId: getDocumentRootSceneId(engine),
    blocks: collectSceneBlocks(engine),
  };
  const payload: EditxNativeDocument =
    state.properties.kind === EDITX_DOCUMENT_KIND
      ? {
          kind: EDITX_DOCUMENT_KIND,
          schemaVersion: EDITX_DOCUMENT_SCHEMA_VERSION,
          id: state.id,
          metadata: state.properties.metadata,
          scene,
        }
      : {
          kind: state.properties.kind,
          schemaVersion: EDITX_TEMPLATE_SCHEMA_VERSION,
          id: state.id,
          metadata: state.properties.metadata,
          variables: state.variables,
          bindings: state.bindings,
          inlineTextBindings: state.inlineTextBindings,
          propertyBindings: state.propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
          scene,
        };
  return JSON.stringify(payload);
}

export async function loadDocumentFromString(
  engine: EngineCore,
  json: string,
  resources?: DocumentResourceBundle,
): Promise<void> {
  const payload: unknown = JSON.parse(json);
  return loadPreparedDocument(engine, prepareDocumentLoad(payload), resources);
}
