import type { FillType, GradientStop, ShapeType } from "@editx/engine";
import type { TextComposition, TextCompositionPreview } from "./text-composition.types";

/**
 * A selectable text style in the legacy Text tool grid (Title, Heading, …).
 * Retained for back-compat; mapped onto the gallery model at read time.
 */
export interface TextStylePreset {
  /** Stable id (also the grid item test id). */
  id: string;
  /** Label shown in the grid. */
  label: string;
  /** Default text content inserted for the block. */
  text?: string;
  /** Multiplier applied to `defaultFontSize`. Default `1`. */
  fontSizeScale?: number;
  /** Font weight for this preset (overrides `defaultFontWeight`). */
  fontWeight?: "normal" | "bold";
}

/**
 * A named category of presets shown as one row in the gallery. Generic over the
 * preset type so it serves both text (`TextPreset`) and shapes (`ShapePreset`).
 */
export interface PresetGroup<T> {
  /** Stable category id (also the merge key for `additionalPresetGroups`). */
  id: string;
  /** Display label (fallback when `labelKey` has no translation). */
  label: string;
  /** i18n key resolved by the gallery; falls back to `label`. */
  labelKey?: string;
  presets: T[];
}

/**
 * CSS-shaped hints for the block-level background box drawn behind the whole
 * text preview — distinct from the run-level highlight pill (`background`).
 */
export interface PreviewBoxStyle {
  background: string;
  borderRadius?: string;
  padding?: string;
  boxShadow?: string;
  border?: string;
}

/**
 * CSS-shaped hints the (gate-9) thumbnail component maps onto inline styles.
 * Kept as plain strings so a `PresetPreview` stays JSON-serializable and the
 * `ui/` thumbnail never needs to import engine or config types.
 */
export interface PreviewStyle {
  fontSize?: string;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  color?: string;
  letterSpacing?: string;
  textDecoration?: string;
  textTransform?: string;
  /** Maps to `-webkit-text-stroke`. */
  textStroke?: string;
  textShadow?: string;
  /** Solid colour or gradient for a shape/text swatch (text: highlight box). */
  background?: string;
  backgroundOpacity?: number;
  /**
   * CSS gradient string painted onto the glyphs via `background-clip: text`
   * (mirrors an inserted `fillGradient`). Takes precedence over `color`.
   */
  /** CSS glyph gradient; `null` explicitly clears an inherited gradient. */
  textGradient?: string | null;
  /** `url(...)` / gradient for an image-filled preview. */
  backgroundImage?: string;
  borderRadius?: string;
  padding?: string;
  clipPath?: string;
  border?: string;
  /** Block-level background box behind the whole sample (text previews). */
  box?: PreviewBoxStyle;
}

/** One styled UTF-16 range carried by a serializable text preview. */
export interface PreviewTextSegment {
  start: number;
  end: number;
  style: PreviewStyle;
}

/** Box padding: one value for all four sides, or per side. */
export type TextBoxPadding =
  | number
  | { top?: number; right?: number; bottom?: number; left?: number };

/**
 * Block-level background box painted behind a whole text block — distinct from
 * the per-run `backgroundColor` highlight. Every length is authored against the
 * 1080 reference edge and multiplied by the canvas scale factor at insertion,
 * like `letterSpacing` / `textStrokeWidth` / `textShadow*`.
 */
export interface TextBackgroundBoxSpec {
  /** Box fill as a hex string; converted to an engine `Color` at insertion. */
  color: string;
  padding?: TextBoxPadding;
  cornerRadius?: number;
  /** Box drop shadow (block shadow API); inert unless the box is enabled. */
  shadow?: { color: string; offsetX?: number; offsetY?: number; blur?: number };
  /** Box outline; same shape as `ShapePreset["stroke"]`. */
  stroke?: { color: string; width: number };
}

/** @deprecated Thumbnails are rendered from the preset by the engine. */
export type PresetPreview =
  | { kind: "text"; sample: string; style?: PreviewStyle; segments?: PreviewTextSegment[] }
  | { kind: "shape"; style?: PreviewStyle }
  | TextCompositionPreview;

/** Serializable style authored for a whole text block or run override. */
export interface TextPresetRunStyle {
  /** Multiplier applied to `text.defaultFontSize` (× canvas scale). */
  fontSizeScale?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  fill?: string;
  fillGradient?: {
    type: "linear" | "radial";
    angle?: number;
    stops: { offset: number; color: string }[];
  };
  letterSpacing?: number;
  textDecoration?: string;
  transform?: "none" | "uppercase" | "lowercase" | "capitalize";
  /** @deprecated Use `transform`. */
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  textStrokeColor?: string;
  textStrokeWidth?: number;
  textShadowColor?: string;
  textShadowBlur?: number;
  textShadowOffsetX?: number;
  textShadowOffsetY?: number;
  /** Per-run highlight box painted behind the glyphs. */
  backgroundColor?: string;
  backgroundOpacity?: number;
  backgroundCornerRadius?: number;
  backgroundPadding?: TextBoxPadding;
}

/** Partial run update; `null` explicitly clears a previously supplied value. */
export type TextPresetRunStyleUpdate = {
  [K in keyof TextPresetRunStyle]?: TextPresetRunStyle[K] | null;
};

/** A UTF-16 half-open range with a partial style update. */
export interface TextRunOverride {
  start: number;
  end: number;
  style: TextPresetRunStyleUpdate;
}

/** Content + visual style for a text block, independent of page geometry. */
export interface TextStyleSpec extends TextPresetRunStyle {
  text: string;
  runOverrides?: TextRunOverride[];
  /** Block-level background box behind the whole block (suppressed when curved). */
  backgroundBox?: TextBackgroundBoxSpec;
  align?: "left" | "center" | "right";
  lineHeight?: number;
  curve?: { radius: number; direction: "up" | "down" };
}

/**
 * Authoring geometry for a text block as normalized page fractions (0..1), so
 * presets stay resolution-independent. All four are required together.
 */
export interface TextLayoutSpec {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
}

/** Forbids any layout field, so geometry is all-or-nothing on a block. */
type NoLayout = { [K in keyof TextLayoutSpec]?: never };

/**
 * One text block within a (possibly multi-block) text preset. Layout is
 * all-or-nothing: either author full geometry (composition presets) or omit it
 * entirely (style presets) to let the engine auto-size and center the block.
 */
export type TextPresetBlock = TextStyleSpec & (TextLayoutSpec | NoLayout);

/** A one-click text preset: one or more styled blocks, optionally grouped. */
export interface TextPreset {
  id: string;
  label: string;
  /** Optional catalog thumbnail URL. Relative remote URLs resolve against the manifest. */
  thumbnailUrl?: string;
  blocks: TextPresetBlock[];
  /** Group inserted blocks into one unit. Defaults to `blocks.length > 1`. */
  group?: boolean;
  composition?: TextComposition;
  /** @deprecated Thumbnails are rendered from the preset by the engine. */
  preview?: PresetPreview;
}

export interface TextFragmentPreset {
  id: string;
  label: string;
  thumbnailUrl?: string;
  fragmentUrl: string;
}

export type TextCatalogPreset = TextPreset | TextFragmentPreset;

/** A one-click shape preset with geometry, fill, stroke, and preview. */
export interface ShapePreset {
  id: string;
  label: string;
  /** Optional catalog thumbnail URL. Relative remote URLs resolve against the manifest. */
  thumbnailUrl?: string;
  shape: {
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
  };
  fill: {
    kind: FillType;
    color?: string;
    gradient?: { type: "linear" | "radial"; angle?: number; stops: GradientStop[] };
    image?: { src: string; mode?: "crop" | "cover" | "fit" | "tile" };
  };
  stroke?: { color: string; width: number };
  /** Starting size as a fraction of the smaller canvas edge (0..1). */
  sizeFraction?: number;
  /** @deprecated Thumbnails are rendered from the preset by the engine. */
  preview?: PresetPreview;
}
