import type { EditxEngine } from "@editx/engine";
import { useCallback } from "react";
import type { ImageEditorConfig } from "../config/config.types";
import { DEFAULT_TEXT_PRESET_GROUPS } from "../config/presets";
import { findPresetById, resolveTextPresetGroups } from "../config/resolve-presets";
import { useImageEditorStore } from "../store/image-editor-store";
import { insertTextPreset } from "./insert-text-preset";
import { useNotifications } from "./use-notifications";

/** Id of a text style preset (matches a preset `id` in the resolved gallery). */
export type TextPreset = string;

const REFERENCE_DIM = 1080;

/** Centered, auto-sized layout for a style block that carries no geometry. */
function centeredTextLayout(pageW: number, pageH: number, fontSize: number, scaleFactor: number) {
  const width = Math.min(pageW * 0.35, 400 * scaleFactor);
  const height = fontSize * 1.5;
  const x = (pageW - width) / 2;
  const y = (pageH - height) / 2;
  return { x, y, width, height };
}

export interface UseTextToolOptions {
  engineRef: React.RefObject<EditxEngine | null>;
  config: ImageEditorConfig;
}

export function useTextTool({ engineRef, config }: UseTextToolOptions) {
  const editableBlockId = useImageEditorStore((s) => s.editableBlockId);
  const { error: notifyError } = useNotifications();

  const handleAddText = useCallback(
    (preset?: TextPreset) => {
      const ce = engineRef.current;
      if (!ce || editableBlockId === null) return;

      const text = config.text ?? {};
      const presets = text.presets ?? [];
      const presetConfig =
        presets.find((p) => p.id === preset) ?? presets.find((p) => p.id === "body") ?? presets[0];

      const fontSizeScale = presetConfig?.fontSizeScale ?? 1;
      const baseFontSize = text.defaultFontSize ?? 24;
      const defaultDefinition = text.defaultFontFace
        ? ce.typeface.get(text.defaultFontFace.sourceId, text.defaultFontFace.typefaceId)
        : undefined;
      const defaultFace = defaultDefinition?.faces.find(
        (face) => face.id === text.defaultFontFace?.faceId,
      );
      const fontFamily =
        defaultDefinition?.family ?? text.defaultFontFamily ?? text.fonts?.[0] ?? "Arial";
      const fill = text.defaultColor ?? "#ffffff";
      const fontWeight =
        defaultFace?.weight ?? presetConfig?.fontWeight ?? text.defaultFontWeight ?? "normal";
      const fontStyle = defaultFace?.style ?? text.defaultFontStyle ?? "normal";
      const letterSpacing = text.defaultLetterSpacing ?? 0;
      const content = presetConfig?.text ?? "Text";

      const { width: pageW, height: pageH } = ce.block.getPageDimensions(editableBlockId);
      const scaleFactor = Math.min(pageW, pageH) / REFERENCE_DIM;
      const fontSize = Math.round(baseFontSize * fontSizeScale * scaleFactor);

      const { x, y, width, height } = centeredTextLayout(pageW, pageH, fontSize, scaleFactor);

      ce.beginBatch();
      const textId = ce.block.addText(editableBlockId, x, y, width, height, content, {
        style: {
          fontSize,
          fontWeight,
          fontStyle,
          fontFamily,
          fontFace: defaultFace && text.defaultFontFace ? { ...text.defaultFontFace } : undefined,
          fill,
          letterSpacing,
        },
      });

      if (text.defaultTextAlign) ce.block.setTextAlign(textId, text.defaultTextAlign);
      if (text.defaultLineHeight !== undefined)
        ce.block.setTextLineHeight(textId, text.defaultLineHeight);
      // Hug the content so default text isn't inserted overly wide.
      ce.block.setTextAutoWidth(textId, true);
      ce.endBatch();

      ce.block.select(textId);
    },
    [engineRef, editableBlockId, config.text],
  );

  const handleAddTextPreset = useCallback(
    (id: string) => {
      const ce = engineRef.current;
      if (!ce || editableBlockId === null) return;

      const text = config.text ?? {};
      const groups = resolveTextPresetGroups({
        builtIn: DEFAULT_TEXT_PRESET_GROUPS,
        presetGroups: text.presetGroups,
        additionalPresetGroups: text.additionalPresetGroups,
        legacyPresets: text.presets,
      });
      const entry = findPresetById(groups, id);
      const preset = entry;
      // Back-compat: unknown ids fall through to the legacy single-block flow.
      if (!preset) {
        handleAddText(id);
        return;
      }

      const { width: pageW, height: pageH } = ce.block.getPageDimensions(editableBlockId);
      if ("fragmentUrl" in preset) {
        const documentId = ce.document.getId();
        const insert = async () => {
          const url = new URL(preset.fragmentUrl, document.baseURI);
          if (!/^https?:$/.test(url.protocol)) throw new Error("Invalid fragment URL");
          const response = await fetch(url);
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const value: unknown = await response.json();
          if (
            engineRef.current !== ce ||
            ce.document.getId() !== documentId ||
            useImageEditorStore.getState().editableBlockId !== editableBlockId
          )
            return;
          const fragment = ce.fragment.parse(value);
          const { width, height } = ce.block.getPageDimensions(editableBlockId);
          const { rootIds } = ce.fragment.insert(fragment, {
            target: { parentId: editableBlockId, frame: { x: 0, y: 0, width, height } },
          });
          if (rootIds[0] !== undefined) ce.block.select(rootIds[0]);
        };
        void insert().catch((error: unknown) => {
          notifyError(`${preset.label}: ${error instanceof Error ? error.message : String(error)}`);
        });
        return;
      }
      const scaleFactor = Math.min(pageW, pageH) / REFERENCE_DIM;
      const selectId = insertTextPreset(
        { engine: ce, pageId: editableBlockId, pageW, pageH, scaleFactor, config: text },
        preset,
      );

      if (selectId !== undefined) ce.block.select(selectId);
    },
    [engineRef, editableBlockId, config.text, handleAddText, notifyError],
  );

  return { handleAddText, handleAddTextPreset };
}
