import {
  colorToHex,
  type EditxEngine,
  FILL_SOLID_COLOR,
  SHAPE_PATH_DATA,
  SHAPE_PATH_PRESERVE_ASPECT,
  SHAPE_PATH_VIEWBOX_HEIGHT,
  SHAPE_PATH_VIEWBOX_WIDTH,
  SHAPE_RECT_CORNER_RADIUS,
} from "@editx/engine";
import type { Frame, Layer, MaskFill } from "./format-model";
import { readPathCommands } from "./vector-path";

type Block = EditxEngine["block"];

export function collectMaskFill(block: Block, id: number, frame: Frame): MaskFill | undefined {
  const shape = block.getShape(id);
  const image = block.getFillImage(id);
  if (
    shape === null ||
    !image ||
    (image.mode !== "cover" && image.mode !== "crop") ||
    image.alignment !== "center" ||
    image.rotation !== 0 ||
    image.flipHorizontal ||
    image.flipVertical
  )
    return;
  const width = block.getFloat(shape, SHAPE_PATH_VIEWBOX_WIDTH);
  const height = block.getFloat(shape, SHAPE_PATH_VIEWBOX_HEIGHT);
  if (!(width > 0 && height > 0) || Math.abs(frame.width / width - frame.height / height) > 1e-6)
    return;
  return {
    pathData: block.getString(shape, SHAPE_PATH_DATA),
    width,
    height,
    scale: image.mode === "crop" ? image.scale : 1,
    offsetX: image.offsetX,
    offsetY: image.offsetY,
  };
}

export function collectGraphic(
  block: Block,
  id: number,
  frame: Frame & { name: string },
  warn: (message: string) => void,
  keepGradients = false,
): Layer | undefined {
  const { name } = frame;
  const kind = block.getKind(id);
  const fill = block.getFill(id);
  const shape = block.getShape(id);
  const filled = block.isFillEnabled(id);
  const gradient = keepGradients && filled && kind !== "path" ? block.getFillGradient(id) : null;
  if (
    (kind !== "rect" && kind !== "ellipse" && kind !== "path") ||
    (filled && !gradient && (fill === null || block.getKind(fill) !== "color"))
  ) {
    warn(`${name}: unsupported shape or fill; skipped.`);
    return;
  }
  const fillColor =
    filled && !gradient && fill !== null ? block.getColor(fill, FILL_SOLID_COLOR) : undefined;
  const strokeColor = block.isStrokeEnabled(id) ? block.getStrokeColor(id) : undefined;
  if (kind === "path") {
    if (shape === null || !fillColor || fillColor.a !== 1) {
      warn(`${name}: only solid opaque vector paths can be exported; skipped.`);
      return;
    }
    const pathData = block.getString(shape, SHAPE_PATH_DATA);
    const width = block.getFloat(shape, SHAPE_PATH_VIEWBOX_WIDTH);
    const height = block.getFloat(shape, SHAPE_PATH_VIEWBOX_HEIGHT);
    if (
      !readPathCommands(pathData) ||
      !Number.isFinite(width + height) ||
      width <= 0 ||
      height <= 0
    ) {
      warn(`${name}: unsupported vector path; skipped.`);
      return;
    }
    const uniform = Math.min(frame.width / width, frame.height / height);
    const viewBox = block.getBool(shape, SHAPE_PATH_PRESERVE_ASPECT)
      ? { width: frame.width / uniform, height: frame.height / uniform }
      : { width, height };
    if (strokeColor) warn(`${name}: vector path outline was not retained.`);
    return { ...frame, kind, fill: colorToHex(fillColor), pathData, viewBox };
  }
  const strokeWidth = block.getStrokeWidth(id);
  const stroke =
    strokeColor &&
    strokeColor.a === 1 &&
    !block.getStrokeGradient(id) &&
    strokeWidth > 0 &&
    Number.isFinite(strokeWidth)
      ? { color: colorToHex(strokeColor), width: strokeWidth }
      : undefined;
  if (strokeColor && !stroke) warn(`${name}: unsupported outline was not retained.`);
  if (!fillColor && !stroke && !gradient) {
    if (!strokeColor) warn(`${name}: shape has no visible fill or outline; skipped.`);
    return;
  }
  if (
    (fillColor && fillColor.a !== 1) ||
    (kind === "rect" && shape !== null && block.getFloat(shape, SHAPE_RECT_CORNER_RADIUS) > 0)
  ) {
    warn(`${name}: transparency or rounded corners were not retained.`);
  }
  return {
    ...frame,
    kind,
    fill: fillColor && colorToHex({ ...fillColor, a: 1 }),
    stroke,
    ...(gradient ? { gradient } : {}),
  };
}
