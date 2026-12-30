import type { AdjustmentParam, EditxEngine } from "@editx/engine";
import type React from "react";
import type { AlignDirection } from "../../hooks/use-block-actions";
import type { PropertySidePanel } from "../../properties/property-store";
import type { AdjustmentValues } from "./adjust-panel";
import { AdjustPanel } from "./adjust-panel";
import { BackgroundPropertyPanel } from "./background-property-panel";
import { ColorPropertyPanel } from "./color-property-panel";
import { FilterPanel } from "./filter-panel";
import { ImageFillPanel } from "./image-fill-panel";
import { PositionPropertyPanel } from "./position-property-panel";
import { ShadowPropertyPanel } from "./shadow-property-panel";
import { ShapeFillPanel } from "./shape-fill-panel";
import { ShapeGeometrySection } from "./shape-geometry-section.component";
import { ShapeReplacePanel } from "./shape-replace-panel";
import { StrokePropertyPanel } from "./stroke-property-panel";
import { TextAdvancedPanel } from "./text-advanced-panel";

interface BlockInspectorProps {
  panel: PropertySidePanel;
  engine: EditxEngine;
  blockId: number;
  blockType: string | null;
  blockEffects: {
    adjustValues: AdjustmentValues;
    handleAdjustChange: (key: AdjustmentParam, value: number) => void;
    handleAdjustCommit: () => void;
    handleAdjustReset: () => void;
    activeFilter: string;
    handleFilterSelect: (filter: string) => void;
  };
  blockActions: {
    bringForward: () => void;
    sendBackward: () => void;
    bringToFront: () => void;
    sendToBack: () => void;
    alignToPage: (direction: AlignDirection) => void;
  };
  propertyEnabled?: boolean;
  onReplaceImage?: (file: File) => Promise<void>;
}

export const BlockInspector: React.FC<BlockInspectorProps> = (props) => {
  const {
    panel,
    engine,
    blockId,
    blockType,
    blockEffects,
    blockActions,
    propertyEnabled,
    onReplaceImage,
  } = props;

  if (!panel) return null;

  const supportsImageEffects =
    blockType === "image" ||
    ((panel === "adjust" || panel === "filter") &&
      blockType === "graphic" &&
      engine.block.getFillImage(blockId) !== null);

  switch (panel) {
    case "shape":
      if (blockType !== "graphic") return null;
      return (
        <div className="flex flex-col gap-3">
          <ShapeGeometrySection engine={engine} blockId={blockId} />
          <ShapeReplacePanel engine={engine} blockId={blockId} />
        </div>
      );
    case "color":
      if (blockType !== "text") return null;
      return <ColorPropertyPanel engine={engine} blockId={blockId} />;
    case "background":
      return (
        <BackgroundPropertyPanel
          engine={engine}
          blockId={blockId}
          blockType={blockType as "text" | "graphic" | "image"}
        />
      );
    case "shadow":
      return (
        <ShadowPropertyPanel
          engine={engine}
          blockId={blockId}
          blockType={blockType as "text" | "graphic" | "image"}
          enabled={propertyEnabled}
        />
      );
    case "stroke":
      return (
        <StrokePropertyPanel
          engine={engine}
          blockId={blockId}
          blockType={blockType as "text" | "graphic" | "image"}
          enabled={propertyEnabled}
        />
      );
    case "fill":
      if (blockType !== "graphic") return null;
      return <ShapeFillPanel engine={engine} blockId={blockId} enabled={propertyEnabled} />;
    case "position":
      return (
        <PositionPropertyPanel
          onBringForward={blockActions.bringForward}
          onSendBackward={blockActions.sendBackward}
          onBringToFront={blockActions.bringToFront}
          onSendToBack={blockActions.sendToBack}
          onAlign={blockActions.alignToPage}
        />
      );
    case "text-advanced":
      if (blockType !== "text") return null;
      return <TextAdvancedPanel engine={engine} blockId={blockId} />;
    case "adjust":
      if (!supportsImageEffects) return null;
      return (
        <AdjustPanel
          values={blockEffects.adjustValues}
          onChange={blockEffects.handleAdjustChange}
          onCommit={blockEffects.handleAdjustCommit}
          onReset={blockEffects.handleAdjustReset}
        />
      );
    case "filter":
      if (!supportsImageEffects) return null;
      return (
        <FilterPanel
          activeFilter={blockEffects.activeFilter}
          onSelect={blockEffects.handleFilterSelect}
        />
      );
    case "imageFill":
      if (blockType !== "image") return null;
      return <ImageFillPanel engine={engine} blockId={blockId} onReplace={onReplaceImage} />;
    default:
      return null;
  }
};
