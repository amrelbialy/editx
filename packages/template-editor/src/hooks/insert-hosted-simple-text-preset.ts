import type { EditxEngine } from "@editx/engine";
import type { HostedSimpleTextPreset } from "../config/hosted-preset.types";

const REFERENCE_EDGE = 1080;
const DEFAULT_FONT_SIZE = 24;

/** Inserts a hosted single-block plain-text preset (Title, Body, …) using host defaults. */
export function insertHostedSimpleTextPreset(
  engine: EditxEngine,
  preset: HostedSimpleTextPreset,
): number {
  const pageId = engine.scene.getCurrentPage();
  if (pageId === null) throw new Error("No active page.");
  const { width: pageW, height: pageH } = engine.scene.getPageProperties(pageId);
  const block = preset.blocks[0];
  if (!block) throw new Error(`Text preset "${preset.id}" must contain one block.`);
  const scale = Math.min(pageW, pageH) / REFERENCE_EDGE;
  const fontSize = Math.round(DEFAULT_FONT_SIZE * (block.fontSizeScale ?? 1) * scale);
  const geometry = hasLayout(block)
    ? {
        x: block.x * pageW,
        y: block.y * pageH,
        width: block.width * pageW,
        height: block.height * pageH,
      }
    : centered(pageW, pageH, fontSize, scale);

  engine.beginBatch();
  try {
    const id = engine.block.addText(
      pageId,
      geometry.x,
      geometry.y,
      geometry.width,
      geometry.height,
      block.text,
      {
        style: {
          fill: "#111827",
          fontFamily: "Arial",
          fontSize,
          fontWeight: block.fontWeight ?? "normal",
        },
      },
    );
    if (block.rotation) engine.block.setRotation(id, block.rotation);
    engine.block.setTextAutoWidth(id, true);
    engine.block.select(id);
    return id;
  } finally {
    engine.endBatch();
  }
}

type Block = HostedSimpleTextPreset["blocks"][number];

function hasLayout(
  block: Block,
): block is Block & { x: number; y: number; width: number; height: number } {
  return (
    block.x !== undefined &&
    block.y !== undefined &&
    block.width !== undefined &&
    block.height !== undefined
  );
}

function centered(pageW: number, pageH: number, fontSize: number, scale: number) {
  const width = Math.min(pageW * 0.35, 400 * scale);
  const height = fontSize * 1.5;
  return { x: (pageW - width) / 2, y: (pageH - height) / 2, width, height };
}
