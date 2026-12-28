import {
  type EditxEngine,
  type FontFaceReference,
  hexToColor,
  type ShapeType,
  type TextRunStyle,
} from "@editx/engine";
import type { ShapePreset } from "../config/shape-preset-catalog";
import type { TextPreset } from "../config/text-preset-catalog";
import type { AssetSourceItem } from "../template-editor.types";

function placement(engine: EditxEngine, width: number, height: number) {
  const pageId = engine.scene.getCurrentPage();
  if (pageId === null) throw new Error("No active page.");
  const page = engine.scene.getPageProperties(pageId);
  return {
    pageId,
    x: Math.max(0, (page.width - width) / 2),
    y: Math.max(0, (page.height - height) / 2),
  };
}

export function insertText(
  engine: EditxEngine,
  text: string,
  fontSize: number,
  style: Partial<TextRunStyle> = {},
): number {
  const width = 480;
  const height = Math.max(80, fontSize * 1.5);
  const { pageId, x, y } = placement(engine, width, height);
  const id = engine.block.addText(pageId, x, y, width, height, text, {
    style: { fill: "#111827", fontFamily: "Arial", fontSize, ...style },
  });
  engine.block.select(id);
  return id;
}

export function insertTextPreset(engine: EditxEngine, preset: TextPreset): number {
  const pageId = engine.scene.getCurrentPage();
  if (pageId === null) throw new Error("No active page.");
  const page = engine.scene.getPageProperties(pageId);
  const blocks = preset.blocks ?? [
    {
      text: preset.text ?? preset.label,
      fontSize: preset.fontSize ?? 32,
      style: preset.style ?? {},
    },
  ];
  const totalHeight = blocks.reduce((sum, block) => sum + block.fontSize * 1.5, 0);
  let y = Math.max(0, (page.height - totalHeight) / 2);

  engine.beginBatch();
  try {
    const ids = blocks.map((block) => {
      const height = block.fontSize * 1.5;
      const id = engine.block.addText(
        pageId,
        Math.max(0, (page.width - Math.min(720, page.width * 0.8)) / 2),
        y,
        Math.min(720, page.width * 0.8),
        height,
        block.text,
        {
          style: { fill: "#111827", fontFamily: "Arial", fontSize: block.fontSize, ...block.style },
        },
      );
      y += height;
      if (preset.curve && !preset.blocks) {
        engine.block.setTextCurve(id, preset.curve.radius, preset.curve.direction);
      }
      return id;
    });
    const selected = ids.length > 1 ? engine.block.group(ids) : ids[0];
    if (selected === undefined) throw new Error("Text preset must contain at least one block.");
    engine.block.select(selected);
    return selected;
  } finally {
    engine.endBatch();
  }
}

export function insertTypefaceText(
  engine: EditxEngine,
  family: string,
  reference: FontFaceReference,
): number {
  engine.beginBatch();
  try {
    const id = insertText(engine, family, 48);
    engine.block.setTextFontFace(id, 0, family.length, reference);
    return id;
  } finally {
    engine.endBatch();
  }
}

export function insertShape(engine: EditxEngine, shape: ShapeType): number {
  const size = 240;
  const { pageId, x, y } = placement(engine, size, size);
  const id = engine.block.addShape(pageId, shape, "color", x, y, size, size);
  engine.block.select(id);
  return id;
}

export function insertShapePreset(engine: EditxEngine, preset: ShapePreset): number {
  const { pageId, x, y } = placement(engine, 240, 240);
  engine.beginBatch();
  try {
    const id = engine.block.addShape(
      pageId,
      preset.geometry.type,
      preset.fill.kind,
      x,
      y,
      240,
      240,
      preset.geometry.type === "path"
        ? { pathData: preset.geometry.pathData, viewBox: preset.geometry.viewBox }
        : { sides: preset.geometry.type === "polygon" ? preset.geometry.sides : undefined },
    );
    engine.block.setShapeGeometry(id, preset.geometry);
    if (preset.fill.kind === "gradient") {
      engine.block.setFillGradient(id, {
        type: "linear",
        angle: preset.fill.angle,
        stops: preset.fill.stops,
      });
    } else if (preset.fill.kind === "image") {
      engine.block.setFillImage(id, {
        src: preset.fill.src,
        mode: "crop",
        source: preset.fill.source,
      });
    } else {
      const color = hexToColor(preset.fill.color);
      engine.block.setFillSolidColor(id, color);
      if (color.a === 0) engine.block.setFillEnabled(id, false);
    }
    if (preset.stroke) {
      engine.block.setStrokeEnabled(id, true);
      engine.block.setStrokeColor(id, hexToColor(preset.stroke.color));
      engine.block.setStrokeWidth(id, preset.stroke.width);
    }
    engine.block.setName(id, preset.label);
    engine.block.select(id);
    return id;
  } finally {
    engine.endBatch();
  }
}

export function insertAsset(engine: EditxEngine, sourceId: string, asset: AssetSourceItem): number {
  const originalWidth = asset.width ?? 800;
  const originalHeight = asset.height ?? 600;
  const scale = Math.min(1, 480 / originalWidth, 480 / originalHeight);
  const width = originalWidth * scale;
  const height = originalHeight * scale;
  const { pageId, x, y } = placement(engine, width, height);
  engine.beginBatch();
  try {
    const id = engine.block.addImage(
      pageId,
      "",
      x,
      y,
      width,
      height,
      originalWidth,
      originalHeight,
    );
    engine.block.setImageSource(id, { type: "asset", sourceId, assetId: asset.id });
    engine.block.setName(id, asset.label);
    engine.block.select(id);
    return id;
  } finally {
    engine.endBatch();
  }
}
