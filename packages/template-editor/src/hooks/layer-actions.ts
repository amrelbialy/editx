import type { EditxEngine } from "@editx/engine";

export function performLayerAction(
  engine: EditxEngine,
  action: "duplicate" | "delete",
  ids: readonly number[],
) {
  const capability = action === "duplicate" ? "duplicatable" : "deletable";
  const eligibleIds = new Set(
    ids.filter((id) => engine.block.getEffectiveCapabilities(id)[capability]),
  );
  const roots = [...eligibleIds].filter((id) => {
    for (
      let parent = engine.block.getParent(id);
      parent !== null;
      parent = engine.block.getParent(parent)
    ) {
      if (eligibleIds.has(parent)) return false;
    }
    return true;
  });
  if (!roots.length) return;

  engine.beginBatch();
  try {
    if (action === "delete") {
      for (const id of roots) engine.block.destroy(id);
    } else {
      const copies = roots.map((id) => engine.block.duplicate(id));
      engine.block.deselectAll();
      for (const id of copies) {
        if (engine.block.getEffectiveCapabilities(id).selectable) {
          engine.block.setSelected(id, true);
        }
      }
    }
  } finally {
    engine.endBatch();
  }
}
