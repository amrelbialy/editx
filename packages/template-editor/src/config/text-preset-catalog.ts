import type { TextRunStyle } from "@editx/engine";
import type { PresetGalleryGroup } from "@editx/ui";

export interface TextPresetBlock {
  text: string;
  fontSize: number;
  style: Partial<TextRunStyle>;
}

export interface TextPreset {
  id: string;
  label: string;
  text?: string;
  fontSize?: number;
  style?: Partial<TextRunStyle>;
  curve?: { radius: number; direction: "up" | "down" };
  blocks?: readonly TextPresetBlock[];
}

export const textPresetGroups: PresetGalleryGroup<TextPreset>[] = [
  {
    id: "plain",
    label: "Plain Text",
    presets: [
      { id: "title", label: "Title", text: "Title", fontSize: 84, style: { fontWeight: "bold" } },
      {
        id: "heading",
        label: "Heading",
        text: "Heading",
        fontSize: 60,
        style: { fontWeight: "bold" },
      },
      {
        id: "subheading",
        label: "Subheading",
        text: "Subheading",
        fontSize: 40,
        style: { fontWeight: "bold" },
      },
      { id: "body", label: "Body Text", text: "Body text", fontSize: 24 },
    ],
  },
  {
    id: "styles",
    label: "Text Styles",
    presets: [
      {
        id: "outline",
        label: "Outline",
        text: "OUTLINE",
        fontSize: 52,
        style: {
          fontWeight: "bold",
          fill: "#00000000",
          textStrokeColor: "#3b82f6",
          textStrokeWidth: 2,
        },
      },
      {
        id: "shadow",
        label: "Shadow",
        text: "Shadow",
        fontSize: 52,
        style: {
          fontWeight: "bold",
          textShadowColor: "#000000",
          textShadowBlur: 7,
          textShadowOffsetX: 3,
          textShadowOffsetY: 3,
        },
      },
      {
        id: "highlight",
        label: "Highlight",
        text: "Highlight",
        fontSize: 48,
        style: {
          fontWeight: "bold",
          backgroundColor: "#facc15",
          backgroundPadding: { left: 8, right: 8, top: 3, bottom: 3 },
        },
      },
      {
        id: "sticker",
        label: "Sticker",
        text: "STICKER",
        fontSize: 48,
        style: {
          fontWeight: "bold",
          fill: "#ffffff",
          backgroundColor: "#2563eb",
          backgroundCornerRadius: 16,
          backgroundPadding: { left: 12, right: 12, top: 5, bottom: 5 },
          textTransform: "uppercase",
        },
      },
      {
        id: "gradient",
        label: "Gradient",
        text: "Gradient",
        fontSize: 52,
        style: {
          fontWeight: "bold",
          fillGradient: {
            type: "linear",
            angle: 0,
            stops: [
              { offset: 0, color: "#f97316" },
              { offset: 1, color: "#db2777" },
            ],
          },
        },
      },
    ],
  },
  {
    id: "combinations",
    label: "Text Combinations",
    presets: [
      {
        id: "title-subtitle",
        label: "Title + Subtitle",
        blocks: [
          { text: "Your big idea", fontSize: 54, style: { fontWeight: "bold" } },
          { text: "A little more detail", fontSize: 24, style: { fill: "#6b7280" } },
        ],
      },
      {
        id: "quote",
        label: "Quote",
        blocks: [
          {
            text: "“Make it simple.”",
            fontSize: 44,
            style: { fontStyle: "italic", fontFamily: "Georgia" },
          },
          { text: "— Your name", fontSize: 20, style: { fontWeight: "bold", fill: "#6b7280" } },
        ],
      },
      {
        id: "announcement",
        label: "Announcement",
        blocks: [
          {
            text: "BIG NEWS",
            fontSize: 48,
            style: { fontWeight: "bold", textTransform: "uppercase" },
          },
          { text: "Coming soon", fontSize: 28, style: { fill: "#6b7280" } },
        ],
      },
    ],
  },
  {
    id: "curved",
    label: "Curved Text",
    presets: [
      {
        id: "arc-up",
        label: "Arc Up",
        text: "FOLLOW YOUR DREAMS",
        fontSize: 36,
        style: { fontWeight: "bold" },
        curve: { radius: 300, direction: "up" },
      },
      {
        id: "arc-down",
        label: "Arc Down",
        text: "GOOD THINGS AHEAD",
        fontSize: 36,
        style: { fontWeight: "bold" },
        curve: { radius: 300, direction: "down" },
      },
    ],
  },
];
