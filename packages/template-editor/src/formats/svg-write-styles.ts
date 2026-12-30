import type { GradientFill, TextRun } from "@editx/engine";
import { color, escapeXml, type Frame } from "./format-model";

export function svgTypography(style: TextRun["style"]): string {
  const fill = color(style.fill) ?? "#000000";
  return `font-size="${style.fontSize ?? 16}" font-family="${escapeXml(style.fontFamily ?? "sans-serif")}" font-weight="${escapeXml(style.fontWeight ?? "normal")}" font-style="${escapeXml(style.fontStyle ?? "normal")}" fill="${fill}"`;
}

export function svgGradient(gradient: GradientFill, id: string, frame: Frame): string {
  const { x, y, width, height } = frame;
  const stops = gradient.stops
    .map((stop) => `<stop offset="${stop.offset}" stop-color="${escapeXml(stop.color)}"/>`)
    .join("");
  const cx = x + width / 2;
  const cy = y + height / 2;
  if (gradient.type === "radial") {
    const radius = Math.hypot(width / 2, height / 2);
    return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${radius}">${stops}</radialGradient>`;
  }
  const angle = ((gradient.angle % 360) + 360) % 360;
  const axes = new Map([
    [0, 'x1="0" y1="0" x2="1" y2="0"'],
    [90, 'x1="0" y1="0" x2="0" y2="1"'],
    [180, 'x1="1" y1="0" x2="0" y2="0"'],
    [270, 'x1="0" y1="1" x2="0" y2="0"'],
  ]);
  const axis = axes.get(angle);
  if (axis) return `<linearGradient id="${id}" ${axis}>${stops}</linearGradient>`;
  const dx = Math.cos((angle * Math.PI) / 180);
  const dy = Math.sin((angle * Math.PI) / 180);
  const half = (Math.abs(dx) * width + Math.abs(dy) * height) / 2;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${cx - dx * half}" y1="${cy - dy * half}" x2="${cx + dx * half}" y2="${cy + dy * half}">${stops}</linearGradient>`;
}
