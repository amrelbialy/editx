import type { PropertyValue } from "../block";
import { SetDerivedPropertyCommand } from "../controller/commands/set-derived-property-command";
import type { EditxEngine } from "../editx-engine";

/** Persists geometry derived by the renderer, rather than an authored style mutation. */
export function setDerivedProperty(
  engine: EditxEngine,
  blockId: number,
  key: string,
  value: PropertyValue,
): void {
  engine.exec(new SetDerivedPropertyCommand(engine._getBlockStore(), blockId, key, value));
  engine.emit("block:stateChanged", [blockId]);
}
