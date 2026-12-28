import { FILL_COLOR } from "./block";
import type { Command } from "./controller/commands";
import { SetPagePropertiesCommand } from "./controller/commands/set-page-properties-command";
import type { EngineCore } from "./engine-core";
import type { Patch } from "./history-manager";
import {
  type PageProperties,
  type PagePropertiesUpdate,
  readPageProperties,
  requireScenePage,
} from "./page-properties";
import { prepareBoundPropertyMutation } from "./property-binding-operations";

export function getPageProperties(engine: EngineCore, pageId: number): PageProperties {
  return readPageProperties(
    requireScenePage(engine._getBlockStore(), engine.getActiveScene(), pageId),
  );
}

export function setPageProperties(
  engine: EngineCore,
  pageId: number,
  update: PagePropertiesUpdate,
): void {
  let command: Command = new SetPagePropertiesCommand(
    engine._getBlockStore(),
    engine.getActiveScene(),
    pageId,
    update,
  );
  if (!(command as SetPagePropertiesCommand).hasChanges) return;
  if (update.backgroundColor !== undefined) {
    const bound = prepareBoundPropertyMutation(engine, pageId, FILL_COLOR, update.backgroundColor);
    if (bound.command) {
      const other = Object.fromEntries(
        Object.entries(update).filter(([key]) => key !== "backgroundColor"),
      );
      const pageCommand = new SetPagePropertiesCommand(
        engine._getBlockStore(),
        engine.getActiveScene(),
        pageId,
        other as PagePropertiesUpdate,
      );
      command = combineCommands(pageCommand, bound.command);
    }
  }
  engine.exec(command);
  engine._deferNotification(() => engine.emit("block:stateChanged", [pageId]));
}

function combineCommands(...commands: readonly Command[]): Command {
  return {
    do(): Patch[] {
      return commands.flatMap((command) => command.do());
    },
  };
}
