import type { EditxEngine } from "@editx/engine";
import { IconButton } from "@editx/ui";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
import { AppearanceBindingRows } from "./appearance-binding-rows.component";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";

interface LayerSectionProps {
  engine: EditxEngine;
  blockId: number;
  blockType: string | undefined;
  movable: boolean;
  rotatable: boolean;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

const alignments = [
  ["left", en.alignLeft, AlignStartVertical],
  ["center", en.alignCenter, AlignCenterVertical],
  ["right", en.alignRight, AlignEndVertical],
  ["top", en.alignTop, AlignStartHorizontal],
  ["middle", en.alignMiddle, AlignCenterHorizontal],
  ["bottom", en.alignBottom, AlignEndHorizontal],
] as const;

/** Layer-level controls: page alignment, rotate & flip, and opacity. */
export const LayerSection: React.FC<LayerSectionProps> = (props) => {
  const { engine, blockId, blockType, movable, rotatable, styleEditable, run } = props;
  const isImage = blockType === "image";
  const flippedHorizontal = isImage && engine.block.isCropFlippedHorizontal(blockId);
  const flippedVertical = isImage && engine.block.isCropFlippedVertical(blockId);
  const rotate = (delta: number) =>
    run(() => engine.block.setRotation(blockId, (engine.block.getRotation(blockId) + delta) % 360));
  const pressed = (active: boolean) => (active ? "bg-primary/20 text-primary" : undefined);

  return (
    <InspectorSection label={en.layer}>
      <fieldset
        aria-label={en.alignment}
        className="m-0 grid min-w-0 grid-cols-6 gap-1 border-0 p-0"
      >
        {alignments.map(([alignment, label, Icon]) => (
          <IconButton
            key={alignment}
            label={label}
            icon={<Icon className="h-4 w-4" />}
            className="h-8 w-full text-muted-foreground"
            disabled={!movable}
            onClick={() => run(() => engine.block.alignToPage(blockId, alignment))}
          />
        ))}
      </fieldset>
      <InspectorRow label={isImage ? en.rotateAndFlip : en.rotation}>
        <div className="flex items-center gap-1">
          <IconButton
            label={en.rotateLeft}
            icon={<RotateCcw className="h-4 w-4" />}
            disabled={!rotatable}
            onClick={() => rotate(-90)}
          />
          <IconButton
            label={en.rotateRight}
            icon={<RotateCw className="h-4 w-4" />}
            disabled={!rotatable}
            onClick={() => rotate(90)}
          />
          {isImage && (
            <>
              <IconButton
                label={en.flipImage}
                icon={<FlipHorizontal2 className="h-4 w-4" />}
                className={pressed(flippedHorizontal)}
                aria-pressed={flippedHorizontal}
                disabled={!styleEditable}
                onClick={() => run(() => engine.block.flipCropHorizontal(blockId))}
              />
              <IconButton
                label={en.flipImageVertical}
                icon={<FlipVertical2 className="h-4 w-4" />}
                className={pressed(flippedVertical)}
                aria-pressed={flippedVertical}
                disabled={!styleEditable}
                onClick={() => run(() => engine.block.flipCropVertical(blockId))}
              />
            </>
          )}
        </div>
      </InspectorRow>
      <AppearanceBindingRows
        engine={engine}
        blockId={blockId}
        styleEditable={styleEditable}
        run={run}
      />
      <InspectorRow label={en.transformLabel}>
        <PropertyLink panel="position" label={en.positionAndSize} />
      </InspectorRow>
    </InspectorSection>
  );
};
