import type { AdjustmentParam, EditxEngine, ShapeType } from "@editx/engine";
import type React from "react";
import type { UseBlockActionsReturn } from "../../hooks/use-block-actions";
import type { TextPreset } from "../../hooks/use-text-tool";
import type { CropPresetId, ImageEditorTool } from "../../store/image-editor-store";
import type { AdjustmentValues } from "../panels/adjust-panel";

export interface SidePanelProps {
  engine: EditxEngine | null;
  selectedShapeId: number | null;
  selectedBlockType: string | null;
  activeTool: ImageEditorTool;
  crop: {
    handleCropPresetChange: (preset: CropPresetId) => void;
    handleResizeDimensions: (w: number, h: number) => void;
    handleCropCancel: () => void;
    cropDimensions: { width: number; height: number } | null;
  };
  rotateFlip: {
    rotationState: { rotation: number; flipH: boolean; flipV: boolean };
    handleRotateClockwise: () => void;
    handleRotateCounterClockwise: () => void;
    handleFlipHorizontal: () => void;
    handleFlipVertical: () => void;
    handleRotateReset: () => void;
  };
  adjustments: {
    adjustValues: AdjustmentValues;
    handleAdjustChange: (key: AdjustmentParam, value: number) => void;
    handleAdjustCommit: () => void;
    handleAdjustReset: () => void;
  };
  filter: {
    activeFilter: string;
    handleFilterSelect: (filter: string) => void;
  };
  addShape: (shape: ShapeType, sides?: number) => void;
  addText: (preset?: TextPreset) => void;
  addTextPreset: (id: string) => void;
  addShapePreset: (id: string) => void;
  addImage: (file: File) => Promise<void>;
  replaceImage: (file: File, blockId: number) => Promise<void>;
  blockEffects: {
    adjustValues: AdjustmentValues;
    handleAdjustChange: (key: AdjustmentParam, value: number) => void;
    handleAdjustCommit: () => void;
    handleAdjustReset: () => void;
    activeFilter: string;
    handleFilterSelect: (filter: string) => void;
  };
  blockActions: UseBlockActionsReturn;
  activeCustomToolPanel?: React.ComponentType;
  customTools?: Array<{ id: string; label: string }>;
}
