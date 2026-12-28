import type { EditxEngine } from "@editx/engine";
import { performLayerAction } from "./layer-actions";
import { toggleLayerLock } from "./layer-lock";
import type { LayerRow } from "./use-document-navigation";

export function useContextualActions(
  engine: EditxEngine,
  layers: readonly LayerRow[],
  run: (action: () => void) => void,
) {
  const selected = layers.filter(({ selected }) => selected);
  const primary = selected[0];
  const capabilities = selected.map(({ id }) => engine.block.getEffectiveCapabilities(id));
  const can = (capability: "movable" | "resizable" | "rotatable" | "deletable" | "duplicatable") =>
    selected.length > 0 && capabilities.every((item) => item[capability]);
  const sameParent =
    selected.length > 1 &&
    selected.every(
      ({ id }) => engine.block.getParent(id) === engine.block.getParent(selected[0].id),
    );
  const canGroup =
    sameParent &&
    capabilities.every(
      ({ movable, selectable, deletable }) => movable && selectable && deletable,
    ) &&
    engine.block.getType(engine.block.getParent(selected[0].id) ?? -1) !== "group";
  const isGroup = primary !== undefined && engine.block.getType(primary.id) === "group";
  const locallyLocked = primary?.canUnlock ?? false;

  return {
    selected,
    primary,
    can,
    canGroup,
    canUngroup:
      isGroup &&
      can("movable") &&
      engine.block
        .getChildren(primary.id)
        .every((id) => engine.block.getEffectiveCapabilities(id).movable),
    locallyLocked,
    run,
    toggleLock: () => {
      if (primary) run(() => toggleLayerLock(engine, primary.id));
    },
    duplicate: () => {
      if (can("duplicatable"))
        run(() =>
          performLayerAction(
            engine,
            "duplicate",
            selected.map(({ id }) => id),
          ),
        );
    },
    delete: () => {
      if (can("deletable"))
        run(() =>
          performLayerAction(
            engine,
            "delete",
            selected.map(({ id }) => id),
          ),
        );
    },
    bringForward: () => {
      if (can("movable"))
        run(() => {
          for (const { id } of selected) engine.block.bringForward(id);
        });
    },
    sendBackward: () => {
      if (can("movable"))
        run(() => {
          for (const { id } of selected) engine.block.sendBackward(id);
        });
    },
    group: () => {
      if (canGroup) run(() => engine.block.group(selected.map(({ id }) => id)));
    },
    ungroup: () => {
      if (primary && isGroup && can("movable")) run(() => engine.block.ungroup(primary.id));
    },
  };
}
