import { registerDragonSupport } from "@lexical/dragon";
import { createEmptyHistoryState, registerHistory } from "@lexical/history";
import { registerRichText } from "@lexical/rich-text";
import {
  $getSelection,
  $isRangeSelection,
  BLUR_COMMAND,
  COMMAND_PRIORITY_HIGH,
  FORMAT_TEXT_COMMAND,
  KEY_DOWN_COMMAND,
  type LexicalEditor,
  PASTE_COMMAND,
} from "lexical";

export function registerTextEditingInput(
  editor: LexicalEditor,
  root: HTMLElement,
  options: {
    canStyle: () => boolean;
    keepFocusWithin?: (target: Element) => boolean;
    close: () => void;
  },
): () => void {
  const within = (target: EventTarget | null) =>
    target instanceof Element && (root.contains(target) || options.keepFocusWithin?.(target));
  let blurTimer: ReturnType<typeof setTimeout> | undefined;
  const dispose = [
    registerRichText(editor),
    registerDragonSupport(editor),
    registerHistory(editor, createEmptyHistoryState(), 1000),
    editor.registerCommand(FORMAT_TEXT_COMMAND, () => !options.canStyle(), COMMAND_PRIORITY_HIGH),
    editor.registerCommand(
      KEY_DOWN_COMMAND,
      (event) => {
        if (event.key !== "Escape" || event.isComposing) return false;
        event.preventDefault();
        event.stopPropagation();
        options.close();
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(
      PASTE_COMMAND,
      (event) => {
        if (!("clipboardData" in event)) return false;
        event.preventDefault();
        const selection = $getSelection();
        const text = event.clipboardData?.getData("text/plain");
        if (text && $isRangeSelection(selection)) selection.insertRawText(text);
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(
      BLUR_COMMAND,
      (event) => {
        clearTimeout(blurTimer);
        if (within(event.relatedTarget)) return false;
        blurTimer = setTimeout(() => {
          const tree = root.getRootNode();
          const active =
            tree instanceof ShadowRoot ? tree.activeElement : root.ownerDocument.activeElement;
          if (!within(active)) options.close();
        }, 10);
        return false;
      },
      COMMAND_PRIORITY_HIGH,
    ),
  ];

  return () => {
    clearTimeout(blurTimer);
    for (const unsubscribe of dispose) unsubscribe();
  };
}

export function focusTextEditingInput(
  editor: LexicalEditor,
  root: HTMLElement,
  point?: { x: number; y: number } | null,
) {
  editor.focus(
    () => {
      if (editor.getRootElement() !== root) return;
      root.focus({ preventScroll: true });
      if (!point) return;
      const document = root.ownerDocument;
      const tree = root.getRootNode();
      const position = document.caretPositionFromPoint?.(
        point.x,
        point.y,
        tree instanceof ShadowRoot ? { shadowRoots: [tree] } : undefined,
      );
      const range = position ? null : document.caretRangeFromPoint?.(point.x, point.y);
      const node = position?.offsetNode ?? range?.startContainer;
      const offset = position?.offset ?? range?.startOffset;
      if (node && offset !== undefined && root.contains(node)) {
        document.getSelection()?.collapse(node, offset);
      }
    },
    { defaultSelection: "rootStart" },
  );
}
