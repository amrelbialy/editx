import { samePersistedValue } from "../../document-change-equality";
import { getDocumentState, setTemplateVariables } from "../../document-state";
import type { EngineCore } from "../../engine-core";
import type { Patch } from "../../history-manager";
import type { TemplateVariable } from "../../template-variable-types";
import type { Command } from "./commands.types";

export class SetTemplateVariablesCommand implements Command {
  constructor(
    private readonly engine: EngineCore,
    private readonly variables: readonly TemplateVariable[],
  ) {}

  do(): Patch[] {
    const state = getDocumentState(this.engine);
    if (samePersistedValue(state.variables, this.variables)) return [];
    const before = {
      properties: state.properties,
      variables: state.variables,
      bindings: state.bindings,
      inlineTextBindings: state.inlineTextBindings,
      propertyBindings: state.propertyBindings,
      imageBindings: state.imageBindings,
      imagePlaceholders: state.imagePlaceholders,
    };
    setTemplateVariables(this.engine, this.variables);
    return [
      {
        document: true,
        before,
        after: {
          properties: state.properties,
          variables: this.variables,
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
