import type { EditxEngine } from "@editx/engine";

export function canCropLayer(engine: EditxEngine, blockId: number): boolean {
  const target = engine.editor.getCropEditTarget(blockId);
  if (!target || !engine.block.getEffectiveCapabilities(blockId).styleEditable) return false;
  const property = target === "source" ? "imageSource" : "fillImageSource";
  return !engine.template
    .listImagePlaceholders()
    .some(
      (item) => item.blockId === blockId && item.property === property && !item.permissions.crop,
    );
}
