import type { Color, PropertyValue } from "./block";
import { assertCapability } from "./block/block-capabilities";
import type { BlockStore } from "./block/block-store";
import {
  FILL_COLOR,
  FILL_SOLID_COLOR,
  OPACITY,
  STROKE_COLOR,
  STROKE_WIDTH,
  VISIBLE,
} from "./block/property-keys";
import type {
  TemplateBindableProperty,
  TemplateBindablePropertyInfo,
} from "./property-binding-types";
import { TEMPLATE_BINDABLE_PROPERTIES } from "./property-binding-types";

export interface ResolvedPropertyTarget {
  readonly blockId: number;
  readonly key: string;
}

export function listBindableProperties(
  store: BlockStore,
  blockId: number,
): readonly TemplateBindablePropertyInfo[] {
  const block = store.get(blockId);
  if (!block) return Object.freeze([]);
  const properties = TEMPLATE_BINDABLE_PROPERTIES.filter(({ property }) =>
    supportsProperty(store, blockId, property),
  );
  return Object.freeze(properties);
}

export function supportsProperty(
  store: BlockStore,
  blockId: number,
  property: TemplateBindableProperty,
): boolean {
  const block = store.get(blockId);
  if (!block) return false;
  if (property === "fillColor")
    return (
      block.type === "page" ||
      (block.type === "graphic" &&
        block.fillId !== null &&
        store.get(block.fillId)?.type === "fill" &&
        store.getKind(block.fillId) === "color")
    );
  if (property === "strokeColor" || property === "strokeWidth") return block.type === "graphic";
  return ["page", "graphic", "text", "image", "group"].includes(block.type);
}

export function resolvePropertyTarget(
  store: BlockStore,
  blockId: number,
  property: TemplateBindableProperty,
): ResolvedPropertyTarget | null {
  if (!supportsProperty(store, blockId, property)) return null;
  if (property === "fillColor") {
    const block = store.get(blockId)!;
    return block.type === "page"
      ? { blockId, key: FILL_COLOR }
      : { blockId: block.fillId!, key: FILL_SOLID_COLOR };
  }
  const keys = {
    strokeColor: STROKE_COLOR,
    opacity: OPACITY,
    strokeWidth: STROKE_WIDTH,
    visible: VISIBLE,
  } as const;
  return { blockId, key: keys[property] };
}

export function readTargetValue(
  store: BlockStore,
  target: ResolvedPropertyTarget,
): Color | number | boolean {
  if (target.key === FILL_COLOR || target.key === FILL_SOLID_COLOR || target.key === STROKE_COLOR)
    return store.getColor(target.blockId, target.key);
  if (target.key === VISIBLE) return store.getBool(target.blockId, target.key);
  return store.getFloat(target.blockId, target.key);
}

export function assertTargetCapability(store: BlockStore, blockId: number): void {
  assertCapability(store, blockId, "styleEditable");
}

export function isTargetValueValid(
  property: TemplateBindableProperty,
  value: PropertyValue,
): boolean {
  if (property === "opacity")
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
  if (property === "strokeWidth")
    return typeof value === "number" && Number.isFinite(value) && value >= 0;
  return true;
}
