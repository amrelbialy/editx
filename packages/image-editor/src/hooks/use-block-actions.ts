import {
  type BlockCapabilities,
  BlockCapabilityError,
  type EditxEngine,
} from "@editx/engine";
import { useCallback, useEffect, useState } from "react";

export type AlignDirection = "left" | "center" | "right" | "top" | "middle" | "bottom";

export interface UseBlockActionsOptions {
  engineRef: React.RefObject<EditxEngine | null>;
  engine?: EditxEngine | null;
  selectedBlockId: number | null;
  onDeselect?: () => void;
}

const LOCK_CAPABILITIES = [
  "movable",
  "resizable",
  "rotatable",
  "deletable",
  "duplicatable",
] as const;
const LOCK_MARKER = "imageEditor/lock";
const lockBaselineKey = (capability: (typeof LOCK_CAPABILITIES)[number]) =>
  `imageEditor/lockBaseline/${capability}`;

function readCapabilities(
  engine: EditxEngine | null,
  blockId: number | null,
  effective: boolean,
): Readonly<BlockCapabilities> | null {
  if (!engine || blockId === null) return null;
  try {
    return effective
      ? engine.block.getEffectiveCapabilities(blockId)
      : engine.block.getCapabilities(blockId);
  } catch (error) {
    if (error instanceof BlockCapabilityError && error.code === "BLOCK_NOT_FOUND") return null;
    throw error;
  }
}

export function useBlockActions({
  engineRef,
  engine,
  selectedBlockId,
  onDeselect,
}: UseBlockActionsOptions) {
  const [revision, setRevision] = useState(0);
  const currentEngine = engine ?? engineRef.current;
  const capabilities = readCapabilities(currentEngine, selectedBlockId, true);
  const localCapabilities = readCapabilities(currentEngine, selectedBlockId, false);
  const isLocked = capabilities
    ? LOCK_CAPABILITIES.every((capability) => !capabilities[capability])
    : false;
  const isLocallyLocked = localCapabilities
    ? LOCK_CAPABILITIES.every((capability) => !localCapabilities[capability])
    : false;

  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!currentEngine || selectedBlockId === null) return;
    // Ancestor capability changes also alter the selected block's effective lock.
    const unsubscribeState = currentEngine.block.onStateChanged([], refresh);
    const unsubscribeHistory = currentEngine.onHistoryChanged(refresh);
    return () => {
      unsubscribeState();
      unsubscribeHistory();
    };
  }, [currentEngine, selectedBlockId, refresh]);

  // Read by capability snapshots above after state/history subscriptions refresh this hook.
  void revision;

  const can = useCallback(
    (capability: "movable" | "deletable" | "duplicatable") =>
      capabilities?.[capability] === true,
    [capabilities],
  );

  const safelyRun = useCallback((action: () => void): boolean => {
    try {
      action();
      return true;
    } catch (error) {
      if (error instanceof BlockCapabilityError) return false;
      throw error;
    }
  }, []);

  const bringForward = useCallback(() => {
    const ce = engineRef.current;
    if (!ce || selectedBlockId === null || !can("movable")) return false;
    return safelyRun(() => ce.block.bringForward(selectedBlockId));
  }, [engineRef, selectedBlockId, can, safelyRun]);

  const sendBackward = useCallback(() => {
    const ce = engineRef.current;
    if (!ce || selectedBlockId === null || !can("movable")) return false;
    return safelyRun(() => ce.block.sendBackward(selectedBlockId));
  }, [engineRef, selectedBlockId, can, safelyRun]);

  const bringToFront = useCallback(() => {
    const ce = engineRef.current;
    if (!ce || selectedBlockId === null || !can("movable")) return false;
    return safelyRun(() => ce.block.bringToFront(selectedBlockId));
  }, [engineRef, selectedBlockId, can, safelyRun]);

  const sendToBack = useCallback(() => {
    const ce = engineRef.current;
    if (!ce || selectedBlockId === null || !can("movable")) return false;
    return safelyRun(() => ce.block.sendToBack(selectedBlockId));
  }, [engineRef, selectedBlockId, can, safelyRun]);

  const duplicate = useCallback(() => {
    const ce = engineRef.current;
    if (!ce || selectedBlockId === null || !can("duplicatable")) return false;
    return safelyRun(() => {
      const newId = ce.block.duplicate(selectedBlockId);
      if (newId !== null) ce.block.select(newId);
    });
  }, [engineRef, selectedBlockId, can, safelyRun]);

  const deleteBlock = useCallback(() => {
    const ce = engineRef.current;
    if (!ce || selectedBlockId === null || !can("deletable")) return false;
    const deleted = safelyRun(() => ce.block.destroy(selectedBlockId));
    if (deleted) onDeselect?.();
    return deleted;
  }, [engineRef, selectedBlockId, can, safelyRun, onDeselect]);

  const alignToPage = useCallback(
    (direction: AlignDirection) => {
      const ce = engineRef.current;
      if (!ce || selectedBlockId === null || !can("movable")) return false;
      return safelyRun(() => ce.block.alignToPage(selectedBlockId, direction));
    },
    [engineRef, selectedBlockId, can, safelyRun],
  );

  const toggleLock = useCallback(() => {
    const ce = engineRef.current;
    if (!ce || selectedBlockId === null) return false;
    ce.beginBatch();
    try {
      if (isLocallyLocked) {
        const hasBaseline = ce.block.getBool(selectedBlockId, LOCK_MARKER);
        ce.block.setCapabilities(
          selectedBlockId,
          Object.fromEntries(
            LOCK_CAPABILITIES.map((capability) => [
              capability,
              hasBaseline ? ce.block.getBool(selectedBlockId, lockBaselineKey(capability)) : true,
            ]),
          ),
        );
        ce.block.setBool(selectedBlockId, LOCK_MARKER, false);
      } else {
        const ownCapabilities = ce.block.getCapabilities(selectedBlockId);
        for (const capability of LOCK_CAPABILITIES) {
          ce.block.setBool(
            selectedBlockId,
            lockBaselineKey(capability),
            ownCapabilities[capability],
          );
        }
        ce.block.setBool(selectedBlockId, LOCK_MARKER, true);
        ce.block.setCapabilities(
          selectedBlockId,
          Object.fromEntries(LOCK_CAPABILITIES.map((capability) => [capability, false])),
        );
      }
    } finally {
      ce.endBatch();
    }
    return true;
  }, [engineRef, selectedBlockId, isLocallyLocked]);

  return {
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    duplicate,
    deleteBlock,
    alignToPage,
    toggleLock,
    capabilities,
    isLocked,
    isLocallyLocked,
  };
}

export type UseBlockActionsReturn = ReturnType<typeof useBlockActions>;
