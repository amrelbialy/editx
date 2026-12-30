import type { GradientFill, TextRun } from "@editx/engine";

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees clockwise around the frame center. */
  rotation?: number;
}

export interface PictureInsets {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function hasVisiblePictureCrop(
  { left, top, right, bottom }: PictureInsets,
  fullExtent = 1,
): boolean {
  return (
    [left, top, right, bottom].every((edge) => Number.isFinite(edge) && edge < fullExtent) &&
    left + right < fullExtent &&
    top + bottom < fullExtent
  );
}

export interface PictureMask extends PictureInsets {
  pathData: string;
  viewBox?: Pick<Frame, "width" | "height">;
}

export interface MaskFill {
  pathData: string;
  width: number;
  height: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface ShapeStroke {
  color: string;
  width: number;
}

export interface ImportGroup {
  name: string;
  transform?: string;
}

export type Layer = Frame & {
  name: string;
  groups?: readonly ImportGroup[];
} & (
    | {
        kind: "text";
        runs: TextRun[];
        align?: "left" | "center" | "right";
        lineHeight?: number;
        baseline?: "font" | "canvas";
      }
    | { kind: "rect" | "ellipse"; fill?: string; stroke?: ShapeStroke; gradient?: GradientFill }
    | { kind: "path"; pathData: string; viewBox: { width: number; height: number }; fill: string }
    | {
        kind: "image";
        src: string;
        mask?: PictureMask;
        maskFill?: MaskFill;
        sourceCrop?: PictureInsets;
      }
  );

export interface FormatPage {
  width: number;
  height: number;
  background?: string;
  layers: Layer[];
}

export interface FormatDesign {
  pages: FormatPage[];
  warnings: string[];
}

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_LAYERS = 500;

export function parseXml(text: string, root: string, namespace: string): Element {
  if (/<!DOCTYPE/i.test(text)) throw new Error("XML document types are not supported.");
  const xml = new DOMParser().parseFromString(text, "application/xml");
  const element = xml.documentElement;
  if (element.localName !== root || element.namespaceURI !== namespace) {
    throw new Error(`Invalid ${root} XML.`);
  }
  return element;
}

export function child(node: Element | undefined, name: string): Element | undefined {
  return Array.from(node?.children ?? []).find((element) => element.localName === name);
}

export function num(node: Element | undefined, key: string, fallback = 0): number {
  const raw = node?.getAttribute(key);
  return raw !== undefined && raw !== null && raw.trim() !== "" ? Number(raw) : fallback;
}

export function validFrame(frame: Frame): boolean {
  return (
    [frame.x, frame.y, frame.width, frame.height, frame.rotation ?? 0].every(
      (value) => Number.isFinite(value) && Math.abs(value) <= 100_000,
    ) &&
    frame.width > 0 &&
    frame.height > 0
  );
}

export function color(value: string | null | undefined): string | undefined {
  if (!value) return;
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return `#${[...value.slice(1)].map((char) => char.repeat(2)).join("")}`;
  }
}

export function rasterDataUrl(value: string | null | undefined): value is string {
  return !!value && /^data:image\/(?:png|jpeg);base64,[a-z0-9+/]+={0,2}$/i.test(value);
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
