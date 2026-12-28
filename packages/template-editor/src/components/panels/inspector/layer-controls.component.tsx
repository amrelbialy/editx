import type { EditxEngine } from "@editx/engine";
import { IconButton, Section } from "@editx/ui";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  FlipHorizontal2,
  FlipVertical2,
} from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";

interface LayerControlsProps {
  engine: EditxEngine;
  blockId: number;
  blockType: string | undefined;
  movable: boolean;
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

export const LayerControls: React.FC<LayerControlsProps> = (props) => {
  const { engine, blockId, blockType, movable, styleEditable, run } = props;
  const isImage = blockType === "image";
  const imageFlippedHorizontal = isImage && engine.block.isCropFlippedHorizontal(blockId);
  const imageFlippedVertical = isImage && engine.block.isCropFlippedVertical(blockId);

  return (
    <>
      <Section label={en.alignment}>
        <div className="grid grid-cols-3 gap-1">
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
        </div>
      </Section>
      {isImage && (
        <Section label={en.flip}>
          <div className="flex gap-1.5">
            <IconButton
              label={en.flipImage}
              icon={<FlipHorizontal2 className="h-4 w-4" />}
              className={imageFlippedHorizontal ? "bg-primary/20 text-primary" : undefined}
              aria-pressed={imageFlippedHorizontal}
              disabled={!styleEditable}
              onClick={() => run(() => engine.block.flipCropHorizontal(blockId))}
            />
            <IconButton
              label={en.flipImageVertical}
              icon={<FlipVertical2 className="h-4 w-4" />}
              className={imageFlippedVertical ? "bg-primary/20 text-primary" : undefined}
              aria-pressed={imageFlippedVertical}
              disabled={!styleEditable}
              onClick={() => run(() => engine.block.flipCropVertical(blockId))}
            />
          </div>
        </Section>
      )}
    </>
  );
};
