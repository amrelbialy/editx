import { type EditxEngine, IMAGE_ORIGINAL_HEIGHT, IMAGE_ORIGINAL_WIDTH } from "@editx/engine";
import { Button, CropControls, type CropControlsTab } from "@editx/ui";
import type React from "react";
import { useEffect, useState } from "react";
import { en } from "../../i18n/en";
import type { ResizePreset } from "../../properties/config.types";
import { DEFAULT_RESIZE_PRESETS } from "../../properties/config-context";
import { useTranslation } from "../../properties/i18n-context";

interface CropPropertyPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  onBack: () => void;
}

const ratios = [
  ["1:1", 1],
  ["4:3", 4 / 3],
  ["3:4", 3 / 4],
  ["16:9", 16 / 9],
  ["9:16", 9 / 16],
] as const;

export const CropPropertyPanel: React.FC<CropPropertyPanelProps> = (props) => {
  const { engine, run, onBack } = props;
  const { t } = useTranslation();

  const [tab, setTab] = useState<CropControlsTab>("aspectRatio");
  const [resizePreset, setResizePreset] = useState<ResizePreset | null>(null);
  const [ratio, setRatio] = useState("free");
  const [dimensions, setDimensions] = useState(() => engine.editor.getCropVisualDimensions());

  useEffect(() => {
    if (engine.editor.getEditMode() !== "Crop") return;
    return engine.onEditModeChanged(({ mode }) => {
      if (mode !== "Crop") onBack();
    });
  }, [engine, onBack]);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = engine.editor.getCropVisualDimensions();
      if (next) {
        setDimensions((current) =>
          current?.width === next.width && current.height === next.height ? current : next,
        );
      }
    }, 200);
    return () => clearInterval(timer);
  }, [engine]);

  if (!dimensions || engine.editor.getEditMode() !== "Crop") return null;

  const width = Math.max(1, dimensions.width);
  const height = Math.max(1, dimensions.height);
  const blockId = engine.editor.getCropBlockId();
  const sourceWidth = blockId === null ? 0 : engine.block.getFloat(blockId, IMAGE_ORIGINAL_WIDTH);
  const sourceHeight = blockId === null ? 0 : engine.block.getFloat(blockId, IMAGE_ORIGINAL_HEIGHT);
  const originalRatio =
    engine.editor.getImageFillCrop()?.sourceAspectRatio ??
    (sourceWidth > 0 && sourceHeight > 0 ? sourceWidth / sourceHeight : null);
  const presets = [
    { id: "free", label: t("inspector.freeCrop"), ratio: "free" as const },
    ...(originalRatio === null
      ? []
      : [{ id: "original", label: t("crop.original"), ratio: "original" as const }]),
    ...ratios.map(([id, ratio]) => ({ id, label: id, ratio })),
  ];
  const ratioLocked = ratio !== "free";

  const applyRatio = (id: string, value: number | null) => {
    run(() => {
      engine.editor.applyCropRatio(value);
      setDimensions(engine.editor.getCropVisualDimensions());
      setRatio(id);
      setResizePreset(null);
    });
  };

  const applyDimensions = (nextWidth: number, nextHeight: number, preset?: ResizePreset) => {
    run(() => {
      const crop = engine.editor.applyCropDimensions(nextWidth, nextHeight);
      if (preset && crop) {
        engine.editor.setCropRatio(crop.width / crop.height);
        setRatio("custom");
      } else if (!ratioLocked) engine.editor.applyCropRatio(null);
      setResizePreset(preset ?? null);
      setDimensions(engine.editor.getCropVisualDimensions());
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">{t("inspector.cropInstructions")}</p>
      <CropControls
        tab={tab}
        onTabChange={setTab}
        dimensions={{
          width,
          height,
          commitOnBlur: true,
          onWidthChange: (value) =>
            applyDimensions(value, ratioLocked ? (value * height) / width : height),
          onHeightChange: (value) =>
            applyDimensions(ratioLocked ? (value * width) / height : width, value),
          ratioLocked,
          onToggleRatioLock: () => {
            if (ratioLocked) applyRatio("free", null);
            else
              run(() => {
                engine.editor.setCropRatio(width / height);
                setRatio("custom");
              });
          },
        }}
        aspectRatios={{
          presets,
          activePreset: ratio,
          onSelect: (id) => {
            if (id === ratio) return;
            const value = presets.find((preset) => preset.id === id)?.ratio;
            applyRatio(
              id,
              value === "original" ? originalRatio : typeof value === "number" ? value : null,
            );
          },
        }}
        resize={{
          groups: DEFAULT_RESIZE_PRESETS,
          activePreset: resizePreset,
          onSelect: (preset) => applyDimensions(preset.width, preset.height, preset),
        }}
        labels={{
          area: t("crop.area"),
          width: t("crop.width"),
          height: t("crop.height"),
          lockRatio: t("crop.lockRatio"),
          unlockRatio: t("crop.unlockRatio"),
          mode: t("a11y.cropMode"),
          aspectRatio: t("crop.aspectRatio"),
          aspectRatioPresets: t("a11y.aspectRatioPresets"),
          resize: t("crop.resize"),
          more: (count) => `${t("gallery.more")} (${count})`,
          less: t("gallery.less"),
        }}
      />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onBack}>
          {en.cancel}
        </Button>
        <Button onClick={() => run(() => engine.editor.commitCrop())}>
          {t("inspector.applyCrop")}
        </Button>
      </div>
    </div>
  );
};
