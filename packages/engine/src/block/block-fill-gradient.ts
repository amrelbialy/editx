import type { EngineCore } from "../engine-core";
import type { GradientFill, GradientStop, GradientType } from "./block.types";
import * as H from "./block-api-helpers";
import { assertPropertyMutations } from "./block-mutation-capabilities";
import { FILL_GRADIENT_ANGLE, FILL_GRADIENT_STOPS, FILL_GRADIENT_TYPE } from "./property-keys";

export function setFillGradient(
  engine: EngineCore,
  fillId: number,
  gradient: { type: GradientType; stops: GradientStop[]; angle?: number },
): void {
  const store = engine._getBlockStore();
  assertPropertyMutations(store, fillId, [
    [FILL_GRADIENT_TYPE, gradient.type],
    [
      FILL_GRADIENT_STOPS,
      gradient.stops.map((stop) => ({ offset: stop.offset, color: stop.color })),
    ],
    [FILL_GRADIENT_ANGLE, gradient.angle ?? 0],
  ]);
  engine.beginBatch();
  H.setString(engine, fillId, FILL_GRADIENT_TYPE, gradient.type);
  H.setProperty(
    engine,
    fillId,
    FILL_GRADIENT_STOPS,
    gradient.stops.map((stop) => ({ offset: stop.offset, color: stop.color })),
  );
  H.setFloat(engine, fillId, FILL_GRADIENT_ANGLE, gradient.angle ?? 0);
  engine.endBatch();
}

export function getFillGradient(engine: EngineCore, fillId: number): GradientFill {
  const store = engine._getBlockStore();
  const raw = store.getProperty(fillId, FILL_GRADIENT_STOPS);
  return {
    type: (store.getProperty(fillId, FILL_GRADIENT_TYPE) as GradientType) ?? "linear",
    angle: store.getFloat(fillId, FILL_GRADIENT_ANGLE),
    stops: Array.isArray(raw)
      ? (raw as GradientStop[]).map((stop) => ({ offset: stop.offset, color: stop.color }))
      : [],
  };
}
