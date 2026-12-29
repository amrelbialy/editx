import type { PropertyConfig, ResizePresetGroup } from "./config.types";

export const DEFAULT_FONT_FAMILIES = [
  "Inter",
  "Arial",
  "Helvetica",
  "Times New Roman",
  "Georgia",
  "Courier New",
  "Verdana",
];

const DEFAULT_COLOR_SWATCHES = [
  "#FFFFFF",
  "#000000",
  "#3B82F6",
  "#6366F1",
  "#10B981",
  "#059669",
  "#EF4444",
  "#DC2626",
  "#F59E0B",
  "#D97706",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#06B6D4",
  "#F97316",
  "#84CC16",
];

export const DEFAULT_RESIZE_PRESETS: ResizePresetGroup[] = [
  {
    label: "Instagram",
    presets: [
      { label: "Landscape Post (1.91:1)", width: 1080, height: 566 },
      { label: "Portrait Post (4:5)", width: 1080, height: 1350 },
      { label: "Square Post (1:1)", width: 1080, height: 1080 },
      { label: "Story / Reel (9:16)", width: 1080, height: 1920 },
      { label: "Profile Photo", width: 320, height: 320 },
    ],
  },
  {
    label: "Facebook",
    presets: [
      { label: "Cover Photo", width: 820, height: 312 },
      { label: "Profile Photo", width: 170, height: 170 },
      { label: "Shared Image (1.91:1)", width: 1200, height: 630 },
      { label: "Post (1:1)", width: 1080, height: 1080 },
      { label: "Story (9:16)", width: 1080, height: 1920 },
      { label: "Event Cover", width: 1920, height: 1080 },
    ],
  },
  {
    label: "TikTok",
    presets: [
      { label: "Profile Photo", width: 200, height: 200 },
      { label: "Video (9:16)", width: 1080, height: 1920 },
    ],
  },
  {
    label: "YouTube",
    presets: [
      { label: "Thumbnail (16:9)", width: 1280, height: 720 },
      { label: "Channel Art", width: 2560, height: 1440 },
    ],
  },
  {
    label: "Print",
    presets: [
      { label: "A4 Portrait", width: 2480, height: 3508 },
      { label: "A4 Landscape", width: 3508, height: 2480 },
      { label: "US Letter", width: 2550, height: 3300 },
      { label: "Postcard", width: 1800, height: 1200 },
    ],
  },
  {
    label: "General",
    presets: [
      { label: "HD (16:9)", width: 1280, height: 720 },
      { label: "Full HD (16:9)", width: 1920, height: 1080 },
      { label: "Square", width: 1080, height: 1080 },
      { label: "4K UHD", width: 3840, height: 2160 },
    ],
  },
];

const propertyConfig: PropertyConfig = {
  colors: DEFAULT_COLOR_SWATCHES,
  adjust: {
    controls: [
      "brightness",
      "contrast",
      "saturation",
      "temperature",
      "sharpness",
      "exposure",
      "shadows",
      "highlights",
      "blacks",
      "whites",
      "gamma",
      "clarity",
    ],
  },
  filter: {},
  text: { fonts: DEFAULT_FONT_FAMILIES, minFontSize: 1, maxFontSize: 500 },
  shapes: { defaultColor: "#3b82f6", defaultStrokeWidth: 0 },
  image: { maxFileSize: 5 * 1024 * 1024, maxDimension: 2048 },
  page: { resizePresets: DEFAULT_RESIZE_PRESETS },
};

/** Static defaults for the property panels ported from the image editor. */
export function useConfig(): PropertyConfig {
  return propertyConfig;
}
