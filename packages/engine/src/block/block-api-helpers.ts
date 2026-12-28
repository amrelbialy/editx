import { SetPropertyCommand } from "../controller/commands";
import { SetTextRunsCommand } from "../controller/commands/set-text-runs-command";
import type { EngineCore } from "../engine-core";
import { assertUnboundPropertyMutation } from "../property-binding-operations";
import {
  applyBoundTextRunsMutation,
  assertUnboundTextMutation,
} from "../template-binding-operations";
import { captureStylePattern, distributeStylePattern } from "../template-text-style-pattern";
import type { Color, PropertyValue, TextRun } from "./block.types";
import { TEXT_CONTENT, TEXT_RUNS } from "./property-keys";
import { getPlainText } from "./text-run-utils";

/** Shared property-access helpers used by all sub-APIs. */

export function getProperty(
  engine: EngineCore,
  id: number,
  key: string,
): PropertyValue | undefined {
  return engine._getBlockStore().getProperty(id, key);
}

export function setProperty(
  engine: EngineCore,
  id: number,
  key: string,
  value: PropertyValue,
): void {
  if (
    key === TEXT_RUNS &&
    Array.isArray(value) &&
    applyBoundTextRunsMutation(engine, id, value as TextRun[], "generic")
  ) {
    engine.emit("block:stateChanged", [id]);
    return;
  }
  assertUnboundTextMutation(engine, id, key, value);
  if (assertUnboundPropertyMutation(engine, id, key, value)) return;
  engine.exec(new SetPropertyCommand(engine._getBlockStore(), id, key, value));
  engine.emit("block:stateChanged", [id]);
}

export function getFloat(engine: EngineCore, id: number, key: string): number {
  return engine._getBlockStore().getFloat(id, key);
}

export function setFloat(engine: EngineCore, id: number, key: string, value: number): void {
  setProperty(engine, id, key, value);
}

export function getBool(engine: EngineCore, id: number, key: string): boolean {
  return engine._getBlockStore().getBool(id, key);
}

export function setBool(engine: EngineCore, id: number, key: string, value: boolean): void {
  setProperty(engine, id, key, value);
}

export function getString(engine: EngineCore, id: number, key: string): string {
  if (key === TEXT_CONTENT) {
    const runs = getProperty(engine, id, TEXT_RUNS);
    return Array.isArray(runs) ? getPlainText(runs as TextRun[]) : "";
  }
  return engine._getBlockStore().getString(id, key);
}

export function setString(engine: EngineCore, id: number, key: string, value: string): void {
  if (key === TEXT_CONTENT) {
    const current = getProperty(engine, id, TEXT_RUNS);
    const runs = Array.isArray(current) ? (current as TextRun[]) : [];
    if (getPlainText(runs) === value) return;
    setTextRuns(engine, id, distributeStylePattern(value, captureStylePattern(runs)), "text");
    return;
  }
  setProperty(engine, id, key, value);
}

export function getColor(engine: EngineCore, id: number, key: string): Color {
  return engine._getBlockStore().getColor(id, key);
}

export function setColor(engine: EngineCore, id: number, key: string, value: Color): void {
  setProperty(engine, id, key, value);
}

export function setTextRuns(
  engine: EngineCore,
  id: number,
  runs: TextRun[],
  intent: "text" | "style",
): void {
  if (applyBoundTextRunsMutation(engine, id, runs, intent)) {
    engine.emit("block:stateChanged", [id]);
    return;
  }
  engine.exec(new SetTextRunsCommand(engine._getBlockStore(), id, runs, intent));
  engine.emit("block:stateChanged", [id]);
}
