import type { EditxEngine } from "@editx/engine";

export function canEditTextBlock(engine: EditxEngine, blockId: number): boolean {
  if (engine.document.getProperties().kind !== "editx-template") return true;
  if (engine.template.getInlineTextBindingForBlock(blockId)) return false;
  const binding = engine.template.getBindingForBlock(blockId);
  return binding === null || binding.direction === "two-way";
}
