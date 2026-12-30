import type { EditxEngine } from "@editx/engine";
import type { ImportGroup } from "./format-model";

type Block = EditxEngine["block"];

export function importGroups(block: Block) {
  const groups: { group: ImportGroup; members: number[] }[] = [];
  function moveTo(next: readonly ImportGroup[]) {
    let common = 0;
    while (groups[common] && groups[common].group === next[common]) common++;
    while (groups.length > common) {
      const entry = groups.pop();
      if (!entry?.members.length) continue;
      const id = block.group(entry.members);
      block.setName(id, entry.group.name);
      add(id);
    }
    for (const group of next.slice(common)) groups.push({ group, members: [] });
  }
  function add(id: number) {
    groups[groups.length - 1]?.members.push(id);
  }
  return { moveTo, add };
}

export function* exportLayers(
  block: Block,
  parent: number,
  keepGroups: boolean,
  warn: (message: string) => void,
  groups: readonly ImportGroup[] = [],
): Generator<{ id: number; groups: readonly ImportGroup[] }> {
  for (const id of block.getChildren(parent)) {
    if (!block.isVisible(id)) continue;
    if (keepGroups && block.getType(id) === "group") {
      const name = block.getName(id) || "Group";
      if (block.getOpacity(id) !== 1) warn(`${name}: group opacity was not retained.`);
      const { x, y } = block.getPosition(id);
      const transform = `translate(${x} ${y}) rotate(${block.getRotation(id)})`;
      yield* exportLayers(block, id, keepGroups, warn, [...groups, { name, transform }]);
    } else {
      yield { id, groups };
    }
  }
}
