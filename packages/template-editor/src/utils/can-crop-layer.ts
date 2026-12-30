import { EDITX_TEMPLATE_KIND, type EditxEngine } from "@editx/engine";

export function canCropLayer(engine: EditxEngine, blockId: number): boolean {
  const target = engine.editor.getCropEditTarget(blockId);
  if (!target || !engine.block.getEffectiveCapabilities(blockId).styleEditable) return false;
  if (engine.document.getProperties().kind !== EDITX_TEMPLATE_KIND) return true;
  const property = target === "source" ? "imageSource" : "fillImageSource";
  return !engine.template
    .listImagePlaceholders()
    .some(
      (item) => item.blockId === blockId && item.property === property && !item.permissions.crop,
    );
}
