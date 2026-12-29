import { cn, GalleryThumbnail } from "@editx/ui";
import type { HostedCatalogTextPreset, HostedShapePreset } from "../../config/hosted-preset.types";

interface HostedPresetThumbnailProps {
  preset: HostedShapePreset | HostedCatalogTextPreset;
}

/**
 * Simple hosted text has no authored fill: its catalog thumbnail is rendered white but
 * inserted with the template editor's dark default, so the preview is darkened to match.
 */
export function HostedPresetThumbnail(props: HostedPresetThumbnailProps) {
  const { preset } = props;
  const usesDefaultFill = "blocks" in preset;

  return (
    <div className={cn("size-full", usesDefaultFill && "[&_img]:brightness-0")}>
      <GalleryThumbnail key={preset.thumbnailUrl} src={preset.thumbnailUrl} />
    </div>
  );
}
