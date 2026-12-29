import type { EditxEngine } from "@editx/engine";
import { mountTextEditingOverlay } from "@editx/engine/konva";
import { useEffect, useState } from "react";
import { en } from "../i18n/en";

function canEditText(engine: EditxEngine, blockId: number): boolean {
  if (!engine.block.exists(blockId) || engine.block.getType(blockId) !== "text") return false;
  const { selectable, textEditable, contentReplaceable } =
    engine.block.getEffectiveCapabilities(blockId);
  if (!selectable || !textEditable || !contentReplaceable) return false;
  if (engine.template.getInlineTextBindingForBlock(blockId)) return false;
  const binding = engine.template.getBindingForBlock(blockId);
  return binding === null || binding.direction === "two-way";
}

export function useInlineTextEditing(
  engine: EditxEngine | null,
  enabled: boolean,
  host: React.RefObject<HTMLDivElement | null>,
) {
  const [blockId, setBlockId] = useState<number | null>(null);
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);

  useEffect(() => {
    if (!engine || !enabled) return;
    let dispose: (() => void) | undefined;
    const close = () => {
      dispose?.();
      dispose = undefined;
      setBlockId(null);
      setRange(null);
    };
    const unsubscribe = engine.block.onBlockDoubleClick((id, clickPosition) => {
      const element = host.current;
      if (!element || !canEditText(engine, id)) return;
      const scope = element.closest(".te-mount");
      close();
      engine.block.select(id);
      const overlay = mountTextEditingOverlay(engine, element, id, {
        label: en.editText,
        clickPosition,
        canEdit: () => canEditText(engine, id),
        onSelectionChange: setRange,
        onClose: close,
        keepFocusWithin: (target) =>
          !!scope?.contains(target) &&
          !!target.closest(
            "[data-text-toolbar], [data-radix-popper-content-wrapper], [role=dialog]",
          ),
      });
      if (!overlay) return;
      dispose = overlay.dispose;
      setBlockId(id);
    });
    return () => {
      unsubscribe();
      close();
    };
  }, [engine, enabled, host]);

  return { blockId: enabled ? blockId : null, range: enabled ? range : null };
}
