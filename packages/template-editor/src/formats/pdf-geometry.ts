import {
  appendBezierCurve,
  closePath,
  concatTransformationMatrix,
  lineTo,
  moveTo,
  type PDFPage,
  type RGB,
  rgb,
} from "pdf-lib";
import type { Frame } from "./format-model";
import type { PathCommand } from "./vector-path";

export const POINTS_PER_PIXEL = 0.75;

export function pdfColor(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16);
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export function pdfFrame(page: PDFPage, { x, y, width, height, rotation = 0 }: Frame) {
  const theta = (rotation * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  page.pushOperators(
    concatTransformationMatrix(
      POINTS_PER_PIXEL * cos,
      -POINTS_PER_PIXEL * sin,
      POINTS_PER_PIXEL * sin,
      POINTS_PER_PIXEL * cos,
      POINTS_PER_PIXEL * (centerX - (width * cos - height * sin) / 2),
      page.getHeight() - POINTS_PER_PIXEL * (centerY - (width * sin + height * cos) / 2),
    ),
  );
}

export function pdfPath(commands: PathCommand[], sx: number, sy: number) {
  return commands.map(({ verb, points }) => {
    if (verb === "Z") return closePath();
    const [a, b, c] = points;
    if (verb === "M") return moveTo(a.x * sx, -a.y * sy);
    if (verb === "L") return lineTo(a.x * sx, -a.y * sy);
    return appendBezierCurve(a.x * sx, -a.y * sy, b.x * sx, -b.y * sy, c.x * sx, -c.y * sy);
  });
}
