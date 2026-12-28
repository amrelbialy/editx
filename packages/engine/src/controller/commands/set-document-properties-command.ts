import { samePersistedValue } from "../../document-change-equality";
import { getDocumentState, setDocumentProperties } from "../../document-state";
import type { DocumentProperties } from "../../document-types";
import type { EngineCore } from "../../engine-core";
import type { Patch } from "../../history-manager";
import type { Command } from "./commands.types";

export class SetDocumentPropertiesCommand implements Command {
  constructor(
    private readonly engine: EngineCore,
    private readonly properties: DocumentProperties,
  ) {}

  do(): Patch[] {
    const state = getDocumentState(this.engine);
    if (samePersistedValue(state.properties, this.properties)) return [];
    const before = {
      properties: state.properties,
      variables: state.variables,
      bindings: state.bindings,
      inlineTextBindings: state.inlineTextBindings,
      propertyBindings: state.propertyBindings,
      imageBindings: state.imageBindings,
      imagePlaceholders: state.imagePlaceholders,
    };
    setDocumentProperties(this.engine, this.properties);
    return [
      {
        document: true,
        before,
        after: {
          properties: this.properties,
          variables: state.variables,
          bindings: state.bindings,
          inlineTextBindings: state.inlineTextBindings,
          propertyBindings: state.propertyBindings,
          imageBindings: state.imageBindings,
          imagePlaceholders: state.imagePlaceholders,
        },
      },
    ];
  }
}
