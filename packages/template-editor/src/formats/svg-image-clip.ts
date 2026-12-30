import {
  escapeXml,
  type Frame,
  hasVisiblePictureCrop,
  type Layer,
  num,
  type PictureInsets,
  rasterDataUrl,
  validFrame,
} from "./format-model";
import { maskImageFrame } from "./mask-image-frame";
import { readSvgFrame, svgRotation } from "./svg-frame";
import { readPathCommands } from "./vector-path";

type ImageLayer = Extract<Layer, { kind: "image" }>;

function sourceFrame(width: number, height: number, crop: PictureInsets): Frame {
  const w = width / (1 - crop.left - crop.right);
  const h = height / (1 - crop.top - crop.bottom);
  return { x: -crop.left * w, y: -crop.top * h, width: w, height: h };
}

export function svgBounds({ x, y, width, height }: Frame): string {
  return `x="${x}" y="${y}" width="${width}" height="${height}"`;
}

export async function writeSvgClip(layer: ImageLayer, index: number): Promise<string | undefined> {
  const { width, height, maskFill, mask, sourceCrop, name, src } = layer;
  let clip: string;
  let image: Frame;
  const box = maskFill ?? mask?.viewBox ?? { width, height };
  const path = maskFill ?? mask;
  if (path) {
    const data = path.pathData;
    if (!readPathCommands(data)) return;
    clip = `<path d="${escapeXml(data)}"/>`;
    if (maskFill) image = await maskImageFrame(maskFill, src);
    else if (mask) {
      image = {
        x: mask.left * box.width,
        y: mask.top * box.height,
        width: (1 - mask.left - mask.right) * box.width,
        height: (1 - mask.top - mask.bottom) * box.height,
      };
    } else return;
  } else if (sourceCrop) {
    clip = `<rect width="${width}" height="${height}"/>`;
    image = sourceFrame(width, height, sourceCrop);
  } else return;
  if (!rasterDataUrl(src) || !validFrame(image)) return;
  const id = `editx-picture-clip-${index}`;
  return `<svg ${svgBounds(layer)}${svgRotation(layer)} aria-label="${escapeXml(name)}" viewBox="0 0 ${box.width} ${box.height}" preserveAspectRatio="none" overflow="visible"><defs><clipPath id="${id}" clipPathUnits="userSpaceOnUse">${clip}</clipPath></defs><image ${svgBounds(image)} preserveAspectRatio="none" href="${src}" clip-path="url(#${id})"/></svg>`;
}

function supports(element: Element, ns: string, tag: string, attributes: string[]): boolean {
  return (
    element.namespaceURI === ns &&
    element.localName === tag &&
    Array.from(element.attributes).every(({ name }) => attributes.includes(name))
  );
}

export function readSvgClip(node: Element, left: number, top: number): ImageLayer | undefined {
  const ns = node.namespaceURI ?? "";
  const [defs, image] = Array.from(node.children);
  const clip = defs?.firstElementChild;
  const shape = clip?.firstElementChild;
  if (
    !image ||
    !clip ||
    !shape ||
    node.childElementCount !== 2 ||
    defs.childElementCount !== 1 ||
    clip.childElementCount !== 1 ||
    image.childElementCount ||
    shape.childElementCount ||
    !supports(node, ns, "svg", [
      "x",
      "y",
      "width",
      "height",
      "transform",
      "aria-label",
      "viewBox",
      "preserveAspectRatio",
      "overflow",
    ]) ||
    !supports(defs, ns, "defs", []) ||
    !supports(clip, ns, "clipPath", ["id", "clipPathUnits"]) ||
    !supports(image, ns, "image", [
      "x",
      "y",
      "width",
      "height",
      "href",
      "preserveAspectRatio",
      "clip-path",
    ]) ||
    node.getAttribute("preserveAspectRatio") !== "none" ||
    node.getAttribute("overflow") !== "visible" ||
    image.getAttribute("preserveAspectRatio") !== "none" ||
    clip.getAttribute("clipPathUnits") !== "userSpaceOnUse" ||
    !clip.id ||
    image.getAttribute("clip-path") !== `url(#${clip.id})`
  )
    return;
  const frame = readSvgFrame(node, left, top);
  const bitmap = {
    x: num(image, "x"),
    y: num(image, "y"),
    width: num(image, "width"),
    height: num(image, "height"),
  };
  const src = image.getAttribute("href");
  const box = node
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (!frame || !validFrame(bitmap) || !rasterDataUrl(src) || !box || box.length !== 4) return;
  const [x, y, width, height] = box;
  if (x !== 0 || y !== 0 || !validFrame({ x, y, width, height })) return;
  const layer = {
    ...frame,
    name: node.getAttribute("aria-label") ?? "<image>",
    kind: "image" as const,
    src,
  };
  if (
    supports(shape, ns, "rect", ["width", "height"]) &&
    num(shape, "width") === width &&
    num(shape, "height") === height
  ) {
    const sourceCrop = {
      left: -bitmap.x / bitmap.width,
      top: -bitmap.y / bitmap.height,
      right: 1 - (width - bitmap.x) / bitmap.width,
      bottom: 1 - (height - bitmap.y) / bitmap.height,
    };
    if (hasVisiblePictureCrop(sourceCrop)) return { ...layer, sourceCrop };
  }
  const pathData = shape.getAttribute("d") ?? "";
  if (
    supports(shape, ns, "path", ["d"]) &&
    readPathCommands(pathData) &&
    Math.abs(frame.width / width - frame.height / height) <= 1e-6
  ) {
    return {
      ...layer,
      mask: {
        viewBox: { width, height },
        pathData,
        left: bitmap.x / width,
        top: bitmap.y / height,
        right: 1 - (bitmap.x + bitmap.width) / width,
        bottom: 1 - (bitmap.y + bitmap.height) / height,
      },
    };
  }
}
