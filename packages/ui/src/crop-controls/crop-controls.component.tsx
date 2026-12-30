import type React from "react";
import { SegmentedControl } from "../segmented-control/segmented-control.component.js";
import { AspectRatioPresets } from "./aspect-ratio-presets.component.js";
import type { CropControlsProps } from "./crop-controls.types.js";
import { CropDimensions } from "./crop-dimensions.component.js";
import { ResizePresets } from "./resize-presets.component.js";

export const CropControls: React.FC<CropControlsProps> = (props) => {
  const { tab, onTabChange, dimensions, aspectRatios, resize, labels } = props;

  return (
    <div className="flex flex-col gap-fluid">
      <CropDimensions {...dimensions} labels={labels} />
      <SegmentedControl
        ariaLabel={labels.mode}
        value={tab}
        onValueChange={onTabChange}
        options={[
          { value: "aspectRatio", label: labels.aspectRatio },
          { value: "resize", label: labels.resize },
        ]}
      />
      {tab === "aspectRatio" && (
        <div role="tabpanel" aria-label={labels.aspectRatio}>
          <div className="text-fluid font-medium text-muted-foreground mb-1">
            {labels.aspectRatio}
          </div>
          <AspectRatioPresets {...aspectRatios} ariaLabel={labels.aspectRatioPresets} />
        </div>
      )}
      {tab === "resize" && resize.groups.length > 0 && (
        <div role="tabpanel" aria-label={labels.resize}>
          <ResizePresets {...resize} more={labels.more} less={labels.less} />
        </div>
      )}
    </div>
  );
};
