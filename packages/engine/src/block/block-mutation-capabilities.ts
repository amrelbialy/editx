import type { PropertyValue, TextRun } from "./block.types";
import { assertCapability, type BlockCapability, isBlockCapability } from "./block-capabilities";
import type { BlockStore } from "./block-store";
import {
  FILL_IMAGE_ASSET_ID,
  FILL_IMAGE_SOURCE_ID,
  FILL_IMAGE_SRC,
  IMAGE_ASSET_ID,
  IMAGE_ORIGINAL_HEIGHT,
  IMAGE_ORIGINAL_WIDTH,
  IMAGE_SOURCE_ID,
  IMAGE_SRC,
  TEXT_CONTENT,
  TEXT_RUNS,
} from "./property-keys";

export type TextRunsMutationIntent = "generic" | "text" | "style";

export function assertPropertyMutation(
  store: BlockStore,
  blockId: number,
  key: string,
  value: PropertyValue,
  textRunsIntent: TextRunsMutationIntent = "generic",
): void {
  const current = store.getProperty(blockId, key);
  if (current === value || JSON.stringify(current) === JSON.stringify(value)) return;
  if (key.startsWith("capability/")) {
    const capability = key.slice("capability/".length);
    if (!isBlockCapability(capability) || typeof value !== "boolean") {
      throw new TypeError(`Invalid block capability property: ${key}`);
    }
    return;
  }
  const transform = transformCapability(key);
  if (transform) {
    assertCapability(store, blockId, transform);
    return;
  }
  if (key === TEXT_CONTENT) {
    assertCapability(store, blockId, "textEditable");
    return;
  }
  if (
    key === IMAGE_SRC ||
    key === IMAGE_SOURCE_ID ||
    key === IMAGE_ASSET_ID ||
    key === IMAGE_ORIGINAL_WIDTH ||
    key === IMAGE_ORIGINAL_HEIGHT ||
    key === FILL_IMAGE_SRC ||
    key === FILL_IMAGE_SOURCE_ID ||
    key === FILL_IMAGE_ASSET_ID
  ) {
    assertCapability(store, blockId, "contentReplaceable");
    return;
  }
  if (key === TEXT_RUNS) {
    assertTextRunsMutation(store, blockId, current, value, textRunsIntent);
    return;
  }
  assertCapability(store, blockId, "styleEditable");
}

export function assertPropertyMutations(
  store: BlockStore,
  blockId: number,
  writes: ReadonlyArray<readonly [string, PropertyValue]>,
): void {
  for (const [key, value] of writes) assertPropertyMutation(store, blockId, key, value);
}

function assertTextRunsMutation(
  store: BlockStore,
  blockId: number,
  current: PropertyValue | undefined,
  value: PropertyValue,
  intent: TextRunsMutationIntent,
): void {
  const before = Array.isArray(current) ? (current as unknown as TextRun[]) : [];
  const after = Array.isArray(value) ? (value as unknown as TextRun[]) : [];
  const contentChanged = plainText(before) !== plainText(after);
  if (intent === "generic") {
    assertCapability(store, blockId, "textEditable");
    assertCapability(store, blockId, "styleEditable");
    return;
  }
  if (contentChanged) assertCapability(store, blockId, "textEditable");
  if (intent === "style") assertCapability(store, blockId, "styleEditable");
  else if (!contentChanged || textEditChangesExistingStyles(before, after)) {
    assertCapability(store, blockId, "styleEditable");
  }
}

function textEditChangesExistingStyles(before: TextRun[], after: TextRun[]): boolean {
  const oldChars = styledCharacters(before);
  const newChars = styledCharacters(after);
  let start = 0;
  while (
    start < oldChars.length &&
    start < newChars.length &&
    oldChars[start].text === newChars[start].text
  ) {
    if (oldChars[start].style !== newChars[start].style) return true;
    start++;
  }
  let oldEnd = oldChars.length - 1;
  let newEnd = newChars.length - 1;
  while (oldEnd >= start && newEnd >= start && oldChars[oldEnd].text === newChars[newEnd].text) {
    if (oldChars[oldEnd].style !== newChars[newEnd].style) return true;
    oldEnd--;
    newEnd--;
  }
  const inherited = new Set<string>();
  if (start > 0) inherited.add(newChars[start - 1].style);
  if (newEnd + 1 < newChars.length) inherited.add(newChars[newEnd + 1].style);
  if (inherited.size === 0) for (const char of oldChars) inherited.add(char.style);
  return newChars.slice(start, newEnd + 1).some((char) => !inherited.has(char.style));
}

function styledCharacters(runs: TextRun[]): Array<{ text: string; style: string }> {
  return runs.flatMap((run) =>
    [...run.text].map((text) => ({ text, style: JSON.stringify(run.style) })),
  );
}

function plainText(runs: TextRun[]): string {
  return runs.map((run) => run.text).join("");
}

function transformCapability(key: string): BlockCapability | null {
  if (key === "transform/position/x" || key === "transform/position/y") return "movable";
  if (key === "transform/size/width" || key === "transform/size/height") return "resizable";
  if (key === "transform/rotation") return "rotatable";
  return null;
}
