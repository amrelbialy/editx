import {
  EDITX_TEMPLATE_KIND,
  type EditxEngine,
  type TemplateBindableProperty,
  type TemplateImageBindingProperty,
} from "@editx/engine";

export function isPropertyDrivenByVariable(
  engine: EditxEngine,
  blockId: number,
  property: TemplateBindableProperty,
): boolean {
  return (
    engine.document.getProperties().kind === EDITX_TEMPLATE_KIND &&
    engine.template.getPropertyBindingForTarget(blockId, property)?.direction === "one-way"
  );
}

export function isImageSourceDrivenByVariable(
  engine: EditxEngine,
  blockId: number,
  property: TemplateImageBindingProperty,
): boolean {
  return (
    engine.document.getProperties().kind === EDITX_TEMPLATE_KIND &&
    !!engine.template.getImageBindingForTarget(blockId, property)
  );
}
