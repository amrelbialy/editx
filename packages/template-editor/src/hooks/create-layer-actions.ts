import type { EditxEngine } from "@editx/engine";
import { performLayerAction } from "./layer-actions";
import { toggleLayerLock } from "./layer-lock";
import type { LayerRow } from "./use-document-navigation";

export function createLayerActions(
  engine: EditxEngine,
  targets: readonly LayerRow[],
  run: (action: () => void) => void,
) {
  const primary = targets[0];
  const capabilities = targets.map(({ id }) => engine.block.getEffectiveCapabilities(id));
  const can = (capability: "movable" | "deletable" | "duplicatable") =>
    targets.length > 0 && capabilities.every((item) => item[capability]);
  const sameParent =
    targets.length > 1 &&
    targets.every(({ id }) => engine.block.getParent(id) === engine.block.getParent(targets[0].id));
  const canGroup =
    sameParent &&
    capabilities.every(
      ({ movable, selectable, deletable }) => movable && selectable && deletable,
    ) &&
    engine.block.getType(engine.block.getParent(targets[0].id) ?? -1) !== "group";
  const canUngroup =
    primary?.type === "group" &&
    can("movable") &&
    engine.block
      .getChildren(primary.id)
      .every((id) => engine.block.getEffectiveCapabilities(id).movable);
  const locallyLocked = primary?.canUnlock ?? false;
  const locked = targets.length > 0 && targets.every((layer) => layer.locked);
  const canToggleLock = targets.length === 1 && (!locked || locallyLocked);

  return {
    targets,
    primary,
    can,
    canGroup,
    canUngroup,
    locked,
    locallyLocked,
    canToggleLock,
    toggleLock: () => {
      if (primary && canToggleLock) run(() => toggleLayerLock(engine, primary.id));
    },
    duplicate: () => {
      if (can("duplicatable"))
        run(() =>
          performLayerAction(
            engine,
            "duplicate",
            targets.map(({ id }) => id),
          ),
        );
    },
    delete: () => {
      if (can("deletable"))
        run(() =>
          performLayerAction(
            engine,
            "delete",
            targets.map(({ id }) => id),
          ),
        );
    },
    bringForward: () => {
      if (can("movable"))
        run(() => {
          for (const { id } of targets) engine.block.bringForward(id);
        });
    },
    sendBackward: () => {
      if (can("movable"))
        run(() => {
          for (const { id } of targets) engine.block.sendBackward(id);
        });
    },
    group: () => {
      if (canGroup) run(() => engine.block.group(targets.map(({ id }) => id)));
    },
    ungroup: () => {
      if (primary && canUngroup) run(() => engine.block.ungroup(primary.id));
    },
  };
}
