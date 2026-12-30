import {
  child,
  type Frame,
  hasVisiblePictureCrop,
  num,
  type PictureInsets,
  type PictureMask,
} from "./format-model";

export function readSourceCrop(fill: Element): PictureInsets | undefined {
  const source = child(fill, "srcRect");
  const stretch = child(fill, "stretch");
  if (!source || !stretch || child(fill, "tile")) return;
  const edges = ["l", "t", "r", "b"];
  const destination = child(stretch, "fillRect");
  if (edges.some((edge) => num(destination, edge) !== 0)) return;
  const [left, top, right, bottom] = edges.map((edge) => num(source, edge) / 100000);
  const crop = { left, top, right, bottom };
  if (hasVisiblePictureCrop(crop)) return crop;
}

export function readPictureMask(
  geometry: Element | undefined,
  fill: Element,
  frame: Frame,
): PictureMask | undefined {
  const paths = child(geometry, "pathLst");
  const path = paths?.firstElementChild;
  if (
    !path ||
    path.localName !== "path" ||
    paths?.children.length !== 1 ||
    (path.hasAttribute("fill") && path.getAttribute("fill") !== "norm") ||
    child(fill, "srcRect") ||
    fill.getAttribute("rotWithShape") === "0" ||
    fill.getAttribute("rotWithShape") === "false" ||
    child(fill, "blip")?.children.length !== 0
  )
    return;

  const stretch = child(fill, "stretch");
  if (!stretch || child(fill, "tile")) return;
  const rect = child(stretch, "fillRect");
  const [left, top, right, bottom] = ["l", "t", "r", "b"].map((key) => num(rect, key) / 100000);
  if (
    ![left, top, right, bottom].every(
      (value) => Number.isFinite(value) && value <= 0 && value >= -3,
    )
  )
    return;

  const width = num(path, "w");
  const height = num(path, "h");
  const commands = Array.from(path.children);
  if (
    !(width > 0) ||
    !(height > 0) ||
    commands.length < 4 ||
    commands.length > 250 ||
    commands[commands.length - 1]?.localName !== "close"
  )
    return;
  const data: string[] = [];
  for (const [index, command] of commands.slice(0, -1).entries()) {
    if (command.localName !== (index === 0 ? "moveTo" : "lnTo")) return;
    const point = child(command, "pt");
    const x = num(point, "x", Number.NaN) / width;
    const y = num(point, "y", Number.NaN) / height;
    if (![x, y].every((value) => Number.isFinite(value) && value >= 0 && value <= 1.00001)) return;
    data.push(
      `${index === 0 ? "M" : "L"}${(Math.min(1, x) * frame.width).toFixed(4)} ${(Math.min(1, y) * frame.height).toFixed(4)}`,
    );
  }
  return { pathData: `${data.join(" ")} Z`, left, top, right, bottom };
}

export function pictureCrop(
  frame: Pick<Frame, "width" | "height">,
  mask: PictureMask,
  width: number,
  height: number,
): { scale: number; offsetX: number; offsetY: number; approximate: boolean } | undefined {
  if (!(width > 0) || !(height > 0)) return;
  const targetX = (frame.width * (1 - mask.left - mask.right)) / width;
  const targetY = (frame.height * (1 - mask.top - mask.bottom)) / height;
  // Keep the source's center displacement while using a uniform scale that covers both axes.
  const factor = Math.max(targetX, targetY);
  const scale = factor / Math.max(frame.width / width, frame.height / height);
  if (scale < 1 - 1e-9 || scale > 4 + 1e-9) return;
  return {
    scale: Math.max(1, Math.min(4, scale)),
    offsetX: (frame.width * (mask.right - mask.left)) / (2 * factor),
    offsetY: (frame.height * (mask.bottom - mask.top)) / (2 * factor),
    approximate: Math.max((factor - targetX) * width, (factor - targetY) * height) > 0.5,
  };
}
