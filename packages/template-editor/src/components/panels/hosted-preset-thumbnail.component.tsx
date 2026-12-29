import { cn, GalleryThumbnail } from "@editx/ui";
import type { HostedShapePreset, HostedTextPreset } from "../../config/hosted-preset.types";

interface HostedPresetThumbnailProps {
  preset: HostedShapePreset | HostedTextPreset;
}

/**
 * Hosted text without an authored fill is rendered white in the catalog thumbnail but
 * inserted with the template editor's dark default, so the preview is darkened to match.
 */
export function HostedPresetThumbnail(props: HostedPresetThumbnailProps) {
  const { preset } = props;
  const usesDefaultFill =
    "blocks" in preset &&
    !preset.composition?.elements.some((element) => element.kind === "shape") &&
    preset.blocks.every((block) => block.fill === undefined && block.fillGradient === undefined);

  return (
    <div className={cn("size-full", usesDefaultFill && "[&_img]:brightness-0")}>
      <GalleryThumbnail key={preset.thumbnailUrl} src={preset.thumbnailUrl} />
    </div>
  );
}
