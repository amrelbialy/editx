import type { CropDimensionsProps } from "./crop-dimensions.component.js";

export interface CropRatioPreset {
  id: string;
  label: string;
  ratio?: number | "free" | "original";
}

export interface CropResizePreset {
  label: string;
  width: number;
  height: number;
}

export interface CropResizePresetGroup {
  label: string;
  presets: readonly CropResizePreset[];
}

export type CropControlsTab = "aspectRatio" | "resize";

export interface CropControlsProps {
  tab: CropControlsTab;
  onTabChange: (tab: CropControlsTab) => void;
  dimensions: Omit<CropDimensionsProps, "labels">;
  aspectRatios: {
    presets: readonly CropRatioPreset[];
    activePreset: string;
    onSelect: (id: string) => void;
  };
  resize: {
    groups: readonly CropResizePresetGroup[];
    activePreset: CropResizePreset | null;
    onSelect: (preset: CropResizePreset) => void;
  };
  labels: CropDimensionsProps["labels"] & {
    mode: string;
    aspectRatio: string;
    aspectRatioPresets: string;
    resize: string;
    more: (count: number) => string;
    less: string;
  };
}
