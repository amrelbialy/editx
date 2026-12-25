import type { EditxEngine } from "../editx-engine";
import type { BlockTransform } from "../render-adapter";

const EPSILON = 0.001;

export function preflightBlockTransform(
  engine: EditxEngine,
  blockId: number,
  transform: BlockTransform,
): void {
  const position = engine.block.getPosition(blockId);
  if (position.x !== transform.x || position.y !== transform.y) {
    engine.block._assertCapability(blockId, "movable");
  }
  if (engine.block.getRotation(blockId) !== transform.rotation) {
    engine.block._assertCapability(blockId, "rotatable");
  }

  if (engine.block.getType(blockId) !== "group") {
    const size = engine.block.getSize(blockId);
    if (size.width !== transform.width || size.height !== transform.height) {
      engine.block._assertCapability(blockId, "resizable");
    }
    return;
  }

  const scaleFactor = uniformScale(transform);
  if (scaleFactor === null || Math.abs(scaleFactor - 1) <= EPSILON) return;
  engine.block._assertCapability(blockId, "resizable");
  preflightScaledDescendants(engine, blockId, scaleFactor);
}

function preflightScaledDescendants(
  engine: EditxEngine,
  groupId: number,
  scaleFactor: number,
): void {
  for (const childId of engine.block.getChildren(groupId)) {
    const position = engine.block.getPosition(childId);
    if (
      scaleGeometry(position.x, scaleFactor) !== position.x ||
      scaleGeometry(position.y, scaleFactor) !== position.y
    ) {
      engine.block._assertCapability(childId, "movable");
    }
    const size = engine.block.getSize(childId);
    if (
      scaleGeometry(size.width, scaleFactor) !== size.width ||
      scaleGeometry(size.height, scaleFactor) !== size.height
    ) {
      engine.block._assertCapability(childId, "resizable");
    }
    if (engine.block.getType(childId) === "group") {
      preflightScaledDescendants(engine, childId, scaleFactor);
    }
  }
}

function uniformScale(transform: BlockTransform): number | null {
  const { scaleX, scaleY } = transform;
  if (
    scaleX === undefined ||
    scaleY === undefined ||
    !Number.isFinite(scaleX) ||
    !Number.isFinite(scaleY) ||
    scaleX <= 0 ||
    scaleY <= 0
  ) {
    return null;
  }
  const tolerance = Math.max(scaleX, scaleY) * EPSILON;
  return Math.abs(scaleX - scaleY) <= tolerance ? (scaleX + scaleY) / 2 : null;
}

function scaleGeometry(value: number, scaleFactor: number): number {
  return Math.round(value * scaleFactor * 10) / 10;
}
