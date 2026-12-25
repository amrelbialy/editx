import { loadBrowserFontFace } from "../typeface-browser";
import type {
  FontFaceReference,
  TypefaceDefinition,
  TypefaceFaceDefinition,
} from "../typeface-types";

export async function validatePortableImage(bytes: Uint8Array, mimeType: string): Promise<void> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(
      new Blob([bytes.slice().buffer as ArrayBuffer], { type: mimeType }),
    );
    if (bitmap.width < 1 || bitmap.height < 1) throw new Error("Image has no intrinsic dimensions");
    bitmap.close();
    return;
  }
  if (
    typeof Image === "function" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  ) {
    const url = URL.createObjectURL(
      new Blob([bytes.slice().buffer as ArrayBuffer], { type: mimeType }),
    );
    try {
      await new Promise<void>((resolve, reject) => {
        const image = new Image();
        image.onload = () =>
          image.naturalWidth > 0 && image.naturalHeight > 0
            ? resolve()
            : reject(new Error("Image has no intrinsic dimensions"));
        image.onerror = () => reject(new Error("Image bytes cannot be decoded"));
        image.src = url;
      });
      return;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  validatePortableImageStructure(bytes, mimeType);
}

export async function validatePortableFont(
  bytes: Uint8Array,
  reference: FontFaceReference,
  definition: TypefaceDefinition,
  face: TypefaceFaceDefinition,
): Promise<void> {
  await loadBrowserFontFace(0, reference, definition, face, {
    bytes,
    embeddingPermission: "allowed",
  });
}

export function decodeIntrinsicImageData(source: string): {
  readonly bytes: Uint8Array;
  readonly mimeType: string;
} | null {
  const match = /^data:(image\/(?:png|jpeg|gif|webp));base64,([a-z0-9+/]+=*)$/i.exec(source);
  if (!match || typeof atob !== "function") return null;
  try {
    return {
      bytes: Uint8Array.from(atob(match[2]!), (value) => value.charCodeAt(0)),
      mimeType: match[1]!.toLowerCase(),
    };
  } catch {
    return null;
  }
}

export function validatePortableImageStructure(bytes: Uint8Array, mimeType: string): void {
  if (mimeType === "image/png") validatePng(bytes);
  else if (mimeType === "image/jpeg") validateJpeg(bytes);
  else if (mimeType === "image/gif") validateGif(bytes);
  else if (mimeType === "image/webp") validateWebp(bytes);
  else throw new Error(`No headless decoder is available for ${mimeType}`);
}

function validatePng(bytes: Uint8Array): void {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 45 || signature.some((value, index) => bytes[index] !== value)) {
    throw new Error("PNG is truncated or has an invalid signature");
  }

  let offset = 8;
  let hasHeader = false;
  let hasEnd = false;
  while (offset + 12 <= bytes.length) {
    const length = u32(bytes, offset);
    const end = offset + 12 + length;
    if (!Number.isSafeInteger(end) || end > bytes.length) throw new Error("PNG chunk is truncated");
    const type = ascii(bytes, offset + 4, 4);
    const expectedCrc = u32(bytes, offset + 8 + length);
    const actualCrc = crc32(bytes.subarray(offset + 4, offset + 8 + length));
    if (expectedCrc !== actualCrc) throw new Error(`PNG ${type} checksum is invalid`);
    if (type === "IHDR") {
      if (hasHeader || offset !== 8 || length !== 13) throw new Error("PNG header is invalid");
      if (u32(bytes, offset + 8) < 1 || u32(bytes, offset + 12) < 1) {
        throw new Error("PNG has no intrinsic dimensions");
      }
      hasHeader = true;
    }
    if (type === "IEND") {
      if (length !== 0 || end !== bytes.length) throw new Error("PNG end is invalid");
      hasEnd = true;
      break;
    }
    offset = end;
  }
  if (!hasHeader || !hasEnd) throw new Error("PNG is missing required chunks");
}

function validateJpeg(bytes: Uint8Array): void {
  if (
    bytes.length < 14 ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8 ||
    bytes[bytes.length - 2] !== 0xff ||
    bytes[bytes.length - 1] !== 0xd9
  ) {
    throw new Error("JPEG is truncated or has an invalid signature");
  }
  let offset = 2;
  let dimensions = false;
  while (offset + 4 <= bytes.length - 2) {
    if (bytes[offset] !== 0xff) throw new Error("JPEG marker is invalid");
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++]!;
    if (marker === 0xda) break;
    const length = (bytes[offset]! << 8) | bytes[offset + 1]!;
    if (length < 2 || offset + length > bytes.length - 2)
      throw new Error("JPEG segment is truncated");
    if (
      [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
        marker,
      )
    ) {
      const height = (bytes[offset + 3]! << 8) | bytes[offset + 4]!;
      const width = (bytes[offset + 5]! << 8) | bytes[offset + 6]!;
      if (length < 7 || width < 1 || height < 1) throw new Error("JPEG has no dimensions");
      dimensions = true;
    }
    offset += length;
  }
  if (!dimensions) throw new Error("JPEG dimensions are missing");
}

function validateGif(bytes: Uint8Array): void {
  const header = ascii(bytes, 0, 6);
  if (
    bytes.length < 14 ||
    (header !== "GIF87a" && header !== "GIF89a") ||
    littleU16(bytes, 6) < 1 ||
    littleU16(bytes, 8) < 1 ||
    bytes[bytes.length - 1] !== 0x3b
  ) {
    throw new Error("GIF is truncated or has no intrinsic dimensions");
  }
}

function validateWebp(bytes: Uint8Array): void {
  if (
    bytes.length < 30 ||
    ascii(bytes, 0, 4) !== "RIFF" ||
    ascii(bytes, 8, 4) !== "WEBP" ||
    littleU32(bytes, 4) + 8 !== bytes.length
  ) {
    throw new Error("WebP is truncated or has an invalid container");
  }
  let offset = 12;
  let imageChunk = false;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const length = littleU32(bytes, offset + 4);
    const end = offset + 8 + length;
    if (end > bytes.length) throw new Error("WebP chunk is truncated");
    const payload = offset + 8;
    if (type === "VP8X" && length >= 10) imageChunk = true;
    else if (type === "VP8L" && length >= 5 && bytes[payload] === 0x2f) imageChunk = true;
    else if (
      type === "VP8 " &&
      length >= 10 &&
      bytes[payload + 3] === 0x9d &&
      bytes[payload + 4] === 0x01 &&
      bytes[payload + 5] === 0x2a
    ) {
      imageChunk =
        (littleU16(bytes, payload + 6) & 0x3fff) > 0 &&
        (littleU16(bytes, payload + 8) & 0x3fff) > 0;
    }
    offset = end + (length & 1);
  }
  if (!imageChunk || offset !== bytes.length) throw new Error("WebP image data is missing");
}

function u32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0
  );
}

function littleU32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  );
}

function littleU16(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
