import type { EditxEngine } from "@editx/engine";
import { en } from "../../i18n/en";
import { readPageLabel } from "../../utils/page-label";

export interface VariableUse {
  blockId: number;
  pageId: number;
  label: string;
}

export function collectVariableUses(engine: EditxEngine): Map<string, VariableUse[]> {
  const { block, scene, template } = engine;
  const pages = new Map(
    scene
      .getPages()
      .map((id, index) => [id, readPageLabel(id, index, scene.getPageProperties(id).name).name]),
  );
  const uses = new Map<string, Map<number, VariableUse>>();
  const add = (variableId: string, blockId: number) => {
    const existing = uses.get(variableId) ?? new Map<number, VariableUse>();
    if (existing.has(blockId)) return;
    let pageId = block.getParent(blockId);
    while (pageId !== null && !pages.has(pageId)) pageId = block.getParent(pageId);
    if (pageId === null) return;
    const layer = block.getName(blockId) || en.variableUseLayer(blockId);
    existing.set(blockId, { blockId, pageId, label: `${pages.get(pageId)} · ${layer}` });
    uses.set(variableId, existing);
  };
  for (const { variableId, blockId } of [
    ...template.listBindings(),
    ...template.listPropertyBindings(),
    ...template.listImageBindings(),
  ])
    add(variableId, blockId);
  for (const { blockId, source } of template.listInlineTextBindings()) {
    for (const segment of source) {
      if (segment.kind === "variable") add(segment.variableId, blockId);
    }
  }
  return new Map(Array.from(uses, ([id, entries]) => [id, Array.from(entries.values())]));
}
