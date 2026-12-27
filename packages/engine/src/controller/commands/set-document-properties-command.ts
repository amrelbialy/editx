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
    const before = getDocumentState(this.engine).properties;
    if (samePersistedValue(before, this.properties)) return [];
    setDocumentProperties(this.engine, this.properties);
    return [{ document: true, before, after: this.properties }];
  }
}
