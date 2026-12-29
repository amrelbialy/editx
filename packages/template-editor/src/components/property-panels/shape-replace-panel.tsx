import type { EditxEngine } from "@editx/engine";
import { PresetGallery } from "@editx/ui";
import type React from "react";
import { shapePresetGroups } from "../../config/shape-preset-catalog";
import { galleryLabels } from "../panels/gallery-labels";
import { PresetThumbnail } from "../panels/preset-thumbnail.component";

interface ShapeReplacePanelProps {
  engine: EditxEngine;
  blockId: number;
}

const replacementGroups = shapePresetGroups.slice(0, 1);

/** Swaps the selected shape's geometry while keeping its fill, stroke, and frame. */
export const ShapeReplacePanel: React.FC<ShapeReplacePanelProps> = (props) => {
  const { engine, blockId } = props;

  return (
    <div className="p-3">
      <PresetGallery
        groups={replacementGroups}
        labels={galleryLabels}
        renderThumbnail={(shape) => <PresetThumbnail preset={shape} />}
        onSelect={(shape) => engine.block.setShapeGeometry(blockId, shape.geometry)}
      />
    </div>
  );
};
