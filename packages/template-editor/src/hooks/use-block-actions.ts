import { BlockCapabilityError, type EditxEngine } from "@editx/engine";
import { useMemo } from "react";

export type AlignDirection = "left" | "center" | "right" | "top" | "middle" | "bottom";

function safelyRun(action: () => void): void {
  try {
    action();
  } catch (error) {
    if (!(error instanceof BlockCapabilityError)) throw error;
  }
}

/** Z-order and page-alignment actions for the selected block, respecting capabilities. */
export function useBlockActions(engine: EditxEngine, blockId: number) {
  return useMemo(
    () => ({
      bringForward: () => safelyRun(() => engine.block.bringForward(blockId)),
      sendBackward: () => safelyRun(() => engine.block.sendBackward(blockId)),
      bringToFront: () => safelyRun(() => engine.block.bringToFront(blockId)),
      sendToBack: () => safelyRun(() => engine.block.sendToBack(blockId)),
      alignToPage: (direction: AlignDirection) =>
        safelyRun(() => engine.block.alignToPage(blockId, direction)),
    }),
    [engine, blockId],
  );
}
