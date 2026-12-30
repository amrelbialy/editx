import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { MaskFill } from "./format-model";
import { maskImageFrame } from "./mask-image-frame";
import { readPathCommands } from "./vector-path";

export interface NativeMask {
  geometry: string;
  fillRect: string;
}

const PATH_EXTENT = 1_000_000;

function polygon({ pathData, width, height }: MaskFill): string | undefined {
  const commands = readPathCommands(pathData);
  if (!commands || commands.length < 4 || commands.length > 250) return;
  const segments: string[] = [];
  for (const [index, command] of commands.entries()) {
    if (index === commands.length - 1 && command.verb === "Z") {
      segments.push("<a:close/>");
      continue;
    }
    if (index === commands.length - 1 || command.verb !== (index === 0 ? "M" : "L")) return;
    const x = command.points[0].x / width;
    const y = command.points[0].y / height;
    if (![x, y].every((value) => value >= 0 && value <= 1.00001)) return;
    const point = (value: number) => Math.round(Math.min(1, value) * PATH_EXTENT);
    const tag = command.verb === "M" ? "moveTo" : "lnTo";
    segments.push(`<a:${tag}><a:pt x="${point(x)}" y="${point(y)}"/></a:${tag}>`);
  }
  return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="${PATH_EXTENT}" h="${PATH_EXTENT}">${segments.join("")}</a:path></a:pathLst></a:custGeom>`;
}

export async function createNativeMask(
  mask: MaskFill,
  src: string,
): Promise<NativeMask | undefined> {
  const { width, height, scale, offsetX, offsetY } = mask;
  if (![width, height, scale, offsetX, offsetY].every(Number.isFinite) || scale < 1 || scale > 4)
    return;
  const geometry = polygon(mask);
  if (!geometry) return;
  const image = await maskImageFrame(mask, src);
  const left = image.x / width;
  const top = image.y / height;
  const right = 1 - left - image.width / width;
  const bottom = 1 - top - image.height / height;
  const insets = [left, top, right, bottom].map((edge) => Math.round(edge * 100000));
  if (!insets.every((edge) => edge <= 0 && edge >= -300000)) return;
  const [l, t, r, b] = insets;
  return { geometry, fillRect: `<a:fillRect l="${l}" t="${t}" r="${r}" b="${b}"/>` };
}

export async function writeNativeMasks(
  pptx: Blob,
  slides: Map<number, Map<number, NativeMask>>,
): Promise<Blob> {
  if (slides.size === 0) return pptx;
  const parts = unzipSync(new Uint8Array(await pptx.arrayBuffer()));
  for (const [number, masks] of slides) {
    const path = `ppt/slides/slide${number}.xml`;
    if (!parts[path]) throw new Error(`Cannot write picture masks for missing slide ${number}.`);
    let pictureIndex = 0;
    let replaced = 0;
    const xml = strFromU8(parts[path]).replace(/<p:pic>[\s\S]*?<\/p:pic>/g, (picture) => {
      const mask = masks.get(pictureIndex++);
      if (!mask) return picture;
      // Reuse the generated picture relationship, frame, and layer order.
      const identity = picture.match(/<p:cNvPr\b[\s\S]*?<\/p:cNvPr>/)?.[0];
      const transform = picture.match(/<a:xfrm\b[\s\S]*?<\/a:xfrm>/)?.[0];
      const embed = picture.match(/<a:blip r:embed="(rId\d+)">/)?.[1];
      if (!identity || !transform || !embed) throw new Error("Cannot preserve the picture mask.");
      replaced++;
      return `<p:sp><p:nvSpPr>${identity}<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${transform}${mask.geometry}<a:blipFill rotWithShape="1"><a:blip r:embed="${embed}"/><a:stretch>${mask.fillRect}</a:stretch></a:blipFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
    });
    if (replaced !== masks.size)
      throw new Error(`Cannot preserve all picture masks on slide ${number}.`);
    parts[path] = strToU8(xml);
  }
  return new Blob([zipSync(parts, { level: 1 })], { type: pptx.type });
}
