import type { ImageFillMode, ShapeType, TextGradient } from "@editx/engine";
import type { TextBackgroundBoxSpec, TextBoxPadding } from "../properties/config.types";

/** Run styling authored against a 1080 px reference edge (`fontSizeScale` × 24 base size). */
export interface HostedTextRunStyle {
  fontSizeScale?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  fill?: string;
  fillGradient?: TextGradient;
  letterSpacing?: number;
  textDecoration?: string;
  transform?: "none" | "uppercase" | "lowercase" | "capitalize";
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  textStrokeColor?: string;
  textStrokeWidth?: number;
  textShadowColor?: string;
  textShadowBlur?: number;
  textShadowOffsetX?: number;
  textShadowOffsetY?: number;
  backgroundColor?: string;
  backgroundOpacity?: number;
  backgroundCornerRadius?: number;
  backgroundPadding?: TextBoxPadding;
}

/** Page-fraction layout (0..1 of page width/height). */
export interface HostedLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
}

export interface HostedTextBlock extends HostedTextRunStyle, Partial<HostedLayout> {
  text: string;
  align?: "left" | "center" | "right";
  lineHeight?: number;
  backgroundBox?: TextBackgroundBoxSpec;
  curve?: { radius: number; direction: "up" | "down" };
  runOverrides?: { start: number; end: number; style: HostedTextRunStyle }[];
}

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

export type HostedCompositionElement =
  | { kind: "text"; block: number; layout: HostedLayout; widthMode?: "auto" | "fixed" }
  | {
      kind: "shape";
      layout: HostedLayout;
      shape: HostedShapeSpec;
      fill: HostedShapeFill;
      stroke?: HostedStroke;
      opacity?: number;
    };

export interface HostedTextPreset {
  readonly origin: "hosted";
  id: string;
  label: string;
  thumbnailUrl?: string;
  group?: boolean;
  blocks: HostedTextBlock[];
  composition?: { elements: HostedCompositionElement[] };
}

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
  text: HostedPresetGroup<HostedTextPreset>[];
  shapes: HostedPresetGroup<HostedShapePreset>[];
}
