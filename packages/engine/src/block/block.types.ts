import type { FontFaceReference } from "../typeface";

export type { FontFaceReference } from "../typeface";

export type BlockType =
  | "scene"
  | "page"
  | "graphic"
  | "text"
  | "image"
  | "group"
  | "effect"
  | "shape"
  | "fill";

export type EffectType = "adjustments" | "filter";

/** Shape geometry types — sub-block kinds for type='shape'. */
export type ShapeType = "rect" | "ellipse" | "polygon" | "star" | "line" | "path";

/** Complete shape replacement descriptor accepted by `BlockAPI.setShapeGeometry`. */
export type ShapeGeometry =
  | { type: "rect"; cornerRadius?: number }
  | { type: "ellipse" }
  | { type: "polygon"; sides?: number }
  | { type: "star"; points?: number; innerDiameter?: number }
  | { type: "line"; pointerLength?: number; pointerWidth?: number }
  | { type: "path"; name?: string; pathData: string; viewBox: PathViewBox };

/** Fill content types — sub-block kinds for type='fill'. */
export type FillType = "color" | "gradient" | "image";

/** Gradient geometry type for a gradient fill. */
export type GradientType = "linear" | "radial";

/** How an image fill is rendered within the shape bounds. */
export type ImageFillMode = "crop" | "cover" | "fit" | "tile";

/** Authored image identity. Resolved URLs and bytes are runtime-only. */
export type ImageSource =
  | { type: "none" }
  | { type: "url"; url: string }
  | { type: "asset"; sourceId: string; assetId: string };

/** Alignment of an automatic image fill within its frame. */
export type ImageFillAlignment =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

/**
 * A single gradient color stop.
 * `offset` is a 0..1 position along the gradient axis; `color` is a CSS color
 * string (hex or rgba) — chosen over {@link Color} so stops serialize compactly,
 * map straight onto Konva `ColorStops`, and match `TextRunStyle.fill`.
 */
export interface GradientStop {
  offset: number;
  color: string;
}

/** Resolved gradient fill descriptor returned by `getFillGradient`. */
export interface GradientFill {
  type: GradientType;
  /** Gradient angle in degrees (linear only; ignored for radial). */
  angle: number;
  stops: GradientStop[];
}

/** Linear gradient descriptor for graphic and text strokes. */
export interface StrokeGradient {
  type: "linear";
  angle: number;
  stops: GradientStop[];
}

/** Resolved image (pattern) fill descriptor returned by `getFillImage`. */
export interface ImageFill {
  src: string;
  source?: ImageSource;
  mode: ImageFillMode;
  alignment?: ImageFillAlignment;
  offsetX: number;
  offsetY: number;
  scale: number;
  rotation?: number;
  flipHorizontal?: boolean;
  flipVertical?: boolean;
}

export interface ResolvedImageFill extends ImageFill {
  alignment: ImageFillAlignment;
  rotation: number;
  flipHorizontal: boolean;
  flipVertical: boolean;
}

export type ImageFillOptions = Pick<ResolvedImageFill, "src"> &
  Partial<Omit<ResolvedImageFill, "src">>;
export type ImageFillUpdate = Partial<ResolvedImageFill>;

/** Direction a curved text baseline bows. */
export type TextCurveDirection = "up" | "down";

/** Resolved curved-text descriptor returned by `getTextCurve` (null when flat). */
export interface TextCurve {
  /** Arc radius in px. `0` (or absent) renders flat. */
  radius: number;
  direction: TextCurveDirection;
}

/** Per-side padding, in px, between the text bounds and the background box edge. */
export interface TextBackgroundPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Geometry used to construct the block-level text background. */
export type TextBackgroundGeometry = "text-union" | "frame";

/** Text background box descriptor. `geometry` is optional for pre-geometry consumers. */
export interface TextBackground {
  enabled: boolean;
  color: Color;
  geometry?: TextBackgroundGeometry;
  /** px; render clamps to min(w,h)/2, the stored value is returned as-is. */
  cornerRadius: number;
  padding: TextBackgroundPadding;
}

/** Fully-resolved text background box descriptor returned by `getTextBackground`. */
export interface ResolvedTextBackground extends TextBackground {
  geometry: TextBackgroundGeometry;
}

/** Partial update for `setTextBackground` — omitted keys are left untouched. */
export interface TextBackgroundOptions {
  enabled?: boolean;
  color?: Color;
  geometry?: TextBackgroundGeometry;
  cornerRadius?: number;
  /** number = all four sides; object = per-side merge. Frame insets are clamped to >= 0. */
  padding?: number | Partial<TextBackgroundPadding>;
}

/** SVG-path viewBox extents used to scale path `d` data into block bounds. */
export interface PathViewBox {
  width: number;
  height: number;
}

export type PageLayoutMode = "VerticalStack" | "HorizontalStack" | "DepthStack" | "Free";

export interface Color {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Text case transform applied at render (original text preserved in the model). */
export type TextTransform = "none" | "uppercase" | "lowercase" | "capitalize";

/**
 * A flat linear/radial gradient fill for a text run. Reuses the shared
 * {@link GradientType}/{@link GradientStop} shapes from the shape-fill work.
 * `angle` is in degrees for linear (default 0); radial ignores it.
 */
export interface TextGradient {
  type: GradientType;
  angle?: number;
  stops: GradientStop[];
}

/** Style properties that can vary per text run (character-level). */
export interface TextRunStyle {
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  fontFace?: FontFaceReference;
  fill?: string;
  /** Gradient fill for the run. When set it overrides the solid `fill`. */
  fillGradient?: TextGradient;
  letterSpacing?: number;
  textDecoration?: string;
  backgroundColor?: string;
  /** 0..1; unset = fully opaque. */
  backgroundOpacity?: number;
  /** px; unset = 0. */
  backgroundCornerRadius?: number;
  /** Per-side px; unset sides default to 0. */
  backgroundPadding?: Partial<TextBackgroundPadding>;
  textTransform?: TextTransform;
  textShadowColor?: string;
  textShadowBlur?: number;
  textShadowOffsetX?: number;
  textShadowOffsetY?: number;
  textStrokeColor?: string;
  textStrokeWidth?: number;
  /** Linear gradient stroke for the run. When set it overrides the solid stroke color. */
  textStrokeGradient?: StrokeGradient;
}

/** A contiguous segment of text with uniform styling. */
export interface TextRun {
  text: string;
  style: TextRunStyle;
}

/**
 * Partial run-style update: `undefined` leaves a property untouched (so a
 * partial edit never clobbers siblings), `null` explicitly clears it.
 */
export type TextRunStyleUpdate = {
  [K in keyof TextRunStyle]?: TextRunStyle[K] | null;
};

export type PropertyValue =
  | number
  | string
  | boolean
  | Color
  | TextRun[]
  | GradientStop[]
  | Readonly<Record<string, string>>;

export interface BlockData {
  id: number;
  type: BlockType;
  kind: string;
  name: string;
  parentId: number | null;
  children: number[];
  effectIds: number[];
  /** Shape sub-block reference (graphic blocks only). */
  shapeId: number | null;
  /** Fill sub-block reference (graphic blocks only). */
  fillId: number | null;
  properties: Record<string, PropertyValue>;
}

/** Recursively marks every property of `T` as readonly. */
export type DeepReadonly<T> = T extends (infer U)[]
  ? ReadonlyArray<DeepReadonly<U>>
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

/** A read-only projection of {@link BlockData} returned by query APIs. */
export type ReadonlyBlockData = DeepReadonly<BlockData>;
