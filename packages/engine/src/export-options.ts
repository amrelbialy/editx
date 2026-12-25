import type { BlockExportOptions, ExportOptions } from "./editor-types";

export function normalizePageExportOptions(
  options?: ExportOptions,
): Readonly<Required<ExportOptions>> {
  if (
    options !== undefined &&
    (options === null || typeof options !== "object" || Array.isArray(options))
  ) {
    throw new TypeError("Page export options must be an object");
  }
  const format = options?.format === undefined ? "png" : options.format;
  if (!["png", "jpeg", "webp"].includes(format)) {
    throw new TypeError("Page export format must be png, jpeg, or webp");
  }
  const quality = options?.quality === undefined ? 0.92 : options.quality;
  if (!Number.isFinite(quality) || quality < 0 || quality > 1) {
    throw new RangeError("Page export quality must be a finite number between 0 and 1");
  }
  const pixelRatio = options?.pixelRatio === undefined ? 1 : options.pixelRatio;
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0) {
    throw new RangeError("Page export pixelRatio must be a finite positive number");
  }
  return Object.freeze({ format, quality, pixelRatio });
}

export function validateBlockExportOptions(options: BlockExportOptions): void {
  if (!Number.isInteger(options.width) || options.width <= 0) {
    throw new RangeError("Block export width must be a positive integer");
  }
  if (!Number.isInteger(options.height) || options.height <= 0) {
    throw new RangeError("Block export height must be a positive integer");
  }
  const padding = options.padding ?? 0;
  if (
    !Number.isFinite(padding) ||
    padding < 0 ||
    padding * 2 >= Math.min(options.width, options.height)
  ) {
    throw new RangeError("Block export padding must leave a positive inner rectangle");
  }
  const pixelRatio = options.pixelRatio ?? 1;
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0) {
    throw new RangeError("Block export pixelRatio must be positive");
  }
}
