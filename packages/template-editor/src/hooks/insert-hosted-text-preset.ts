import type { EditxEngine } from "@editx/engine";
import type {
  HostedLayout,
  HostedTextBlock,
  HostedTextPreset,
} from "../config/hosted-preset.types";
import { applyTextBackgroundBox } from "../utils/apply-text-background-box";
import {
  convertHostedRunOverrides,
  convertHostedRunStyle,
  HOSTED_BASE_FONT_SIZE,
  HOSTED_REFERENCE_EDGE,
  toInitialRunStyle,
} from "../utils/hosted-preset-run-style";
import { addHostedShape, pageContext } from "./insert-hosted-shape-preset";

const DEFAULT_TEXT_FILL = "#111827";

interface Context {
  engine: EditxEngine;
  pageId: number;
  pageW: number;
  pageH: number;
  scale: number;
}

/** Inserts a hosted text preset (single block, stack, or composition) as one undo step. */
export function insertHostedTextPreset(engine: EditxEngine, preset: HostedTextPreset): number {
  const page = pageContext(engine);
  const context = {
    engine,
    ...page,
    scale: Math.min(page.pageW, page.pageH) / HOSTED_REFERENCE_EDGE,
  };

  engine.beginBatch();
  try {
    const ids = preset.composition
      ? preset.composition.elements.map((element) => {
          if (element.kind === "text") {
            const block = preset.blocks[element.block];
            if (!block) throw new Error(`Text preset "${preset.id}" has an invalid block.`);
            return insertTextBlock(context, block, element.layout, element.widthMode);
          }
          const id = addHostedShape(
            engine,
            context.pageId,
            element,
            frame(context, element.layout),
            context.scale,
          );
          if (element.opacity !== undefined) engine.block.setOpacity(id, element.opacity);
          if (element.layout.rotation) engine.block.setRotation(id, element.layout.rotation);
          return id;
        })
      : preset.blocks.map((block) =>
          insertTextBlock(
            context,
            block,
            block.x === undefined ? undefined : (block as HostedLayout),
            preset.blocks.length === 1 && !block.curve ? "auto" : "fixed",
          ),
        );

    const shouldGroup = ids.length > 1 && (preset.group ?? true);
    const selected = shouldGroup ? engine.block.group(ids) : ids[0];
    if (selected === undefined) throw new Error("Text preset must contain at least one block.");
    if (shouldGroup) engine.block.refitGroupBounds(selected);
    engine.block.select(selected);
    return selected;
  } finally {
    engine.endBatch();
  }
}

function frame({ pageW, pageH }: Context, layout: HostedLayout) {
  return {
    x: layout.x * pageW,
    y: layout.y * pageH,
    width: layout.width * pageW,
    height: layout.height * pageH,
  };
}

function insertTextBlock(
  context: Context,
  block: HostedTextBlock,
  layout: HostedLayout | undefined,
  widthMode: "auto" | "fixed" = "fixed",
): number {
  const { engine, pageId, pageW, pageH, scale } = context;
  const style = toInitialRunStyle(convertHostedRunStyle(block, scale));
  style.fontSize ??= Math.round(HOSTED_BASE_FONT_SIZE * scale);
  style.fontFamily ??= "Arial";
  style.fill ??= DEFAULT_TEXT_FILL;
  delete style.fillGradient;

  const geometry = layout ? frame(context, layout) : centered(pageW, pageH, style.fontSize, scale);
  const id = engine.block.addText(
    pageId,
    geometry.x,
    geometry.y,
    geometry.width,
    geometry.height,
    block.text,
    { style },
  );
  if (block.align) engine.block.setTextAlign(id, block.align);
  if (block.lineHeight !== undefined) engine.block.setTextLineHeight(id, block.lineHeight);
  if (block.curve) {
    engine.block.setTextCurve(id, block.curve.radius * scale, block.curve.direction);
  } else if (block.fillGradient) {
    engine.block.setTextGradient(id, 0, block.text.length, block.fillGradient);
  }
  for (const override of convertHostedRunOverrides(block, scale)) {
    engine.block.setTextStyle(id, override.start, override.end, override.style);
  }
  if (block.backgroundBox) applyTextBackgroundBox(engine, id, block.backgroundBox, scale);
  if (layout?.rotation) engine.block.setRotation(id, layout.rotation);
  if (widthMode === "auto") engine.block.setTextAutoWidth(id, true);
  return id;
}

function centered(pageW: number, pageH: number, fontSize: number, scale: number) {
  const width = Math.min(pageW * 0.35, 400 * scale);
  const height = fontSize * 1.5;
  return { x: (pageW - width) / 2, y: (pageH - height) / 2, width, height };
}
