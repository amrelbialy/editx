import type { EditxEngine, ResolvedBlockCapabilities } from "@editx/engine";

const capabilities = ["movable", "resizable", "rotatable", "deletable", "duplicatable"] as const;
// Use the existing document keys so either editor can unlock a layer without losing permissions.
const marker = "imageEditor/lock";
const baseline = (capability: (typeof capabilities)[number]) =>
  `imageEditor/lockBaseline/${capability}`;

export function readLayerLock(
  engine: EditxEngine,
  id: number,
  effective: Readonly<ResolvedBlockCapabilities> = engine.block.getEffectiveCapabilities(id),
) {
  return {
    locked: capabilities.every((capability) => !effective[capability]),
    canUnlock: engine.block.getBool(id, marker),
  };
}

export function toggleLayerLock(engine: EditxEngine, id: number) {
  const { locked, canUnlock } = readLayerLock(engine, id);
  if (locked && !canUnlock) return;
  const own = engine.block.getCapabilities(id);
  const update = Object.fromEntries(
    capabilities.map((capability) => [
      capability,
      canUnlock ? engine.block.getBool(id, baseline(capability)) : false,
    ]),
  );

  engine.beginBatch();
  try {
    if (!canUnlock) {
      for (const capability of capabilities) {
        engine.block.setBool(id, baseline(capability), own[capability]);
      }
    }
    engine.block.setCapabilities(id, update);
    engine.block.setBool(id, marker, !canUnlock);
  } finally {
    engine.endBatch();
  }
}
