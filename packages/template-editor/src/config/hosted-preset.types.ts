import type { ImageFillMode, ShapeType, TextGradient } from "@editx/engine";

export interface HostedShapeSpec {
  kind: ShapeType;
  sides?: number;
  points?: number;
  innerDiameter?: number;
  cornerRadius?: number;
  pointerLength?: number;
  pointerWidth?: number;
  name?: string;
  pathData?: string;
  viewBox?: { width: number; height: number };
}

export interface HostedShapeFill {
  kind: "color" | "gradient" | "image";
  color?: string;
  gradient?: TextGradient;
  image?: { src: string; mode?: ImageFillMode };
}

export interface HostedStroke {
  color: string;
  width: number;
}

export interface HostedTextFragmentPreset {
  readonly origin: "hosted";
  id: string;
  label: string;
  thumbnailUrl?: string;
  fragmentUrl: string;
}

export interface HostedSimpleTextPreset {
  readonly origin: "hosted";
  id: string;
  label: string;
  thumbnailUrl?: string;
  blocks: [
    {
      text: string;
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      rotation?: number;
      fontSizeScale?: number;
      fontWeight?: string;
    },
  ];
}

export type HostedCatalogTextPreset = HostedTextFragmentPreset | HostedSimpleTextPreset;

export interface HostedShapePreset {
  readonly origin: "hosted";
  id: string;
  label: string;
  thumbnailUrl?: string;
  shape: HostedShapeSpec;
  fill: HostedShapeFill;
  stroke?: HostedStroke;
  sizeFraction?: number;
}

export interface HostedPresetGroup<T> {
  id: string;
  label: string;
  presets: T[];
}

export interface HostedPresetCatalog {
  text: HostedPresetGroup<HostedCatalogTextPreset>[];
  shapes: HostedPresetGroup<HostedShapePreset>[];
}
