import type { FormatDesign } from "./format-model";
import { readSvgDocument, validateSvgRasterTree } from "./svg-document";

export async function rasterizeSvg(xml: string, signal: AbortSignal): Promise<FormatDesign> {
  const { root, width: viewWidth, height: viewHeight } = readSvgDocument(xml);
  validateSvgRasterTree(root);
  const viewport = (key: string) => {
    const raw = root.getAttribute(key)?.trim();
    if (!raw || !/^(?:\d+\.?\d*|\.\d+)(?:px)?$/.test(raw)) return undefined;
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) && value > 0 ? value : undefined;
  };
  const viewportWidth = viewport("width");
  const viewportHeight = viewport("height");
  const width =
    viewportWidth ?? (viewportHeight ? (viewportHeight * viewWidth) / viewHeight : viewWidth);
  const height =
    viewportHeight ?? (viewportWidth ? (viewportWidth * viewHeight) / viewWidth : viewHeight);
  if (width > 4096 || height > 4096) {
    throw new Error("SVG image import supports up to 4096 pixels per side.");
  }
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  const source = new Blob([new XMLSerializer().serializeToString(root)], {
    type: "image/svg+xml",
  });
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width);
    canvas.height = Math.ceil(height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not create a canvas for SVG image import.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      pages: [
        {
          width,
          height,
          layers: [
            {
              kind: "image",
              src: canvas.toDataURL("image/png"),
              name: "Flattened SVG",
              x: 0,
              y: 0,
              width,
              height,
            },
          ],
        },
      ],
      warnings: ["SVG imported as a single image. Its original layers are not editable."],
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
