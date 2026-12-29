import { type EditxEngine, hexToColor, type ShapeGeometry } from "@editx/engine";
import type {
  HostedShapeFill,
  HostedShapePreset,
  HostedShapeSpec,
  HostedStroke,
} from "../config/hosted-preset.types";
import { toShapeGeometry } from "../config/hosted-preset-values";

export function pageContext(engine: EditxEngine) {
  const pageId = engine.scene.getCurrentPage();
  if (pageId === null) throw new Error("No active page.");
  const { width, height } = engine.scene.getPageProperties(pageId);
  return { pageId, pageW: width, pageH: height };
}

/** Adds a hosted shape block with its paint applied; call inside the caller's batch. */
export function addHostedShape(
  engine: EditxEngine,
  pageId: number,
  spec: { shape: HostedShapeSpec; fill: HostedShapeFill; stroke?: HostedStroke },
  frame: { x: number; y: number; width: number; height: number },
  scale: number,
): number {
  const geometry = toShapeGeometry(spec.shape);
  if (!geometry) throw new Error("Invalid hosted shape geometry.");
  const id = engine.block.addShape(
    pageId,
    geometry.type,
    spec.fill.kind,
    frame.x,
    frame.y,
    frame.width,
    frame.height,
    geometry.type === "path"
      ? { pathData: geometry.pathData, viewBox: geometry.viewBox }
      : { sides: geometry.type === "polygon" ? geometry.sides : undefined },
  );
  const { fill, stroke } = spec;
  if (fill.kind === "gradient" && fill.gradient) {
    engine.block.setFillGradient(id, fill.gradient);
  } else if (fill.kind === "image" && fill.image) {
    engine.block.setFillImage(id, fill.image);
  } else {
    const color = hexToColor(fill.color ?? "#3b82f6");
    engine.block.setFillSolidColor(id, color);
    if (color.a === 0) engine.block.setFillEnabled(id, false);
  }
  if (stroke) {
    engine.block.setStrokeEnabled(id, true);
    engine.block.setStrokeColor(id, hexToColor(stroke.color));
    engine.block.setStrokeWidth(id, stroke.width * scale);
  }
  engine.block.setShapeGeometry(id, scaleGeometry(geometry, scale));
  return id;
}

function scaleGeometry(geometry: ShapeGeometry, scale: number): ShapeGeometry {
  if (geometry.type === "rect") {
    return { ...geometry, cornerRadius: (geometry.cornerRadius ?? 0) * scale };
  }
  if (geometry.type === "line") {
    return {
      ...geometry,
      pointerLength: (geometry.pointerLength ?? 0) * scale,
      pointerWidth: (geometry.pointerWidth ?? 0) * scale,
    };
  }
  return geometry;
}

export function insertHostedShapePreset(engine: EditxEngine, preset: HostedShapePreset): number {
  const { pageId, pageW, pageH } = pageContext(engine);
  const size = Math.min(pageW, pageH) * (preset.sizeFraction ?? 0.5);
  const width = preset.shape.kind === "line" ? pageW * 0.5 : size;
  const frame = { x: (pageW - width) / 2, y: (pageH - size) / 2, width, height: size };

  engine.beginBatch();
  try {
    // Hosted stroke widths are authored in canvas pixels for standalone shapes.
    const id = addHostedShape(engine, pageId, preset, frame, 1);
    engine.block.setName(id, preset.label);
    engine.block.select(id);
    return id;
  } finally {
    engine.endBatch();
  }
}
