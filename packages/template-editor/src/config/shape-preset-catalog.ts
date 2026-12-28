import type { GradientStop, ImageSource, ShapeGeometry } from "@editx/engine";
import type { PresetGalleryGroup } from "@editx/ui";

type ShapePaint =
  | { kind: "color"; color: string }
  | { kind: "gradient"; angle: number; stops: GradientStop[] }
  | { kind: "image"; src: string; source: ImageSource };

export interface ShapePreset {
  id: string;
  label: string;
  geometry: ShapeGeometry;
  fill: ShapePaint;
  stroke?: { color: string; width: number };
}

const geometry: readonly { id: string; label: string; shape: ShapeGeometry }[] = [
  { id: "rectangle", label: "Rectangle", shape: { type: "rect" } },
  {
    id: "rounded-rectangle",
    label: "Rounded Rectangle",
    shape: { type: "rect", cornerRadius: 18 },
  },
  { id: "circle", label: "Circle", shape: { type: "ellipse" } },
  { id: "triangle", label: "Triangle", shape: { type: "polygon", sides: 3 } },
  { id: "pentagon", label: "Pentagon", shape: { type: "polygon", sides: 5 } },
  { id: "star", label: "Star", shape: { type: "star", points: 5, innerDiameter: 0.45 } },
  {
    id: "heart",
    label: "Heart",
    shape: {
      type: "path",
      name: "Heart",
      pathData: "M50 88 12 51C-7 30 9 5 31 12c8 2 14 8 19 15 5-7 11-13 19-15 22-7 38 18 19 39Z",
      viewBox: { width: 100, height: 100 },
    },
  },
  {
    id: "diamond",
    label: "Diamond",
    shape: {
      type: "path",
      name: "Diamond",
      pathData: "M50 4 96 50 50 96 4 50Z",
      viewBox: { width: 100, height: 100 },
    },
  },
];

const filled: ShapePreset[] = geometry.map((item) => ({
  id: `filled-${item.id}`,
  label: item.label,
  geometry: item.shape,
  fill: { kind: "color" as const, color: "#3b82f6" },
}));

const outline: ShapePreset[] = geometry.map((item) => ({
  id: `outline-${item.id}`,
  label: item.label,
  geometry: item.shape,
  fill: { kind: "color" as const, color: "#ffffff00" },
  stroke: { color: "#3b82f6", width: 6 },
}));

const gradients: ShapePreset[] = geometry.slice(0, 5).map((item) => ({
  id: `gradient-${item.id}`,
  label: item.label,
  geometry: item.shape,
  fill: {
    kind: "gradient" as const,
    angle: 45,
    stops: [
      { offset: 0, color: "#f97316" },
      { offset: 1, color: "#db2777" },
    ],
  },
}));

const abstract: ShapePreset[] = geometry.slice(5).map((item, index) => ({
  id: `abstract-${item.id}`,
  label: item.label,
  geometry: item.shape,
  fill: {
    kind: "color" as const,
    color: ["#8b5cf6", "#14b8a6", "#f59e0b"][index] ?? "#8b5cf6",
  },
}));

export const shapePresetGroups: PresetGalleryGroup<ShapePreset>[] = [
  { id: "filled", label: "Filled", presets: filled },
  { id: "outline", label: "Outline", presets: outline },
  { id: "gradient", label: "Gradient", presets: gradients },
  { id: "abstract", label: "Abstract", presets: abstract },
];

export function createImageShapePresets(
  sourceId: string,
  assets: readonly { id: string; label: string; thumbnailUrl?: string }[],
): ShapePreset[] {
  return assets.map((asset) => ({
    id: `image-${sourceId}-${asset.id}`,
    label: asset.label,
    geometry: { type: "rect" },
    fill: {
      kind: "image",
      src: asset.thumbnailUrl ?? "",
      source: { type: "asset", sourceId, assetId: asset.id },
    },
  }));
}
