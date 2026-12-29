import type { FontFaceReference } from "@editx/engine";

export interface ResizePreset {
  label: string;
  width: number;
  height: number;
}

export interface ResizePresetGroup {
  label: string;
  presets: ResizePreset[];
}

export interface ImageToolConfig {
  maxFileSize?: number;
  maxDimension?: number;
}

export type TextBoxPadding =
  | number
  | { top?: number; right?: number; bottom?: number; left?: number };

export interface TextBackgroundBoxSpec {
  color: string;
  padding?: TextBoxPadding;
  cornerRadius?: number;
  shadow?: { color: string; offsetX?: number; offsetY?: number; blur?: number };
  stroke?: { color: string; width: number };
}

export interface PropertyConfig {
  colors: string[];
  adjust: { controls?: string[] };
  filter: { presets?: string[] };
  text: {
    fonts?: string[];
    fontFaces?: FontFaceReference[];
    minFontSize?: number;
    maxFontSize?: number;
  };
  typefaceProvider?: { definitions?: [] };
  shapes: {
    defaultColor?: string;
    defaultStrokeColor?: string;
    defaultStrokeWidth?: number;
  };
  image: ImageToolConfig;
  page: { resizePresets: ResizePresetGroup[] };
}
