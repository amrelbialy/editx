import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import {
  Button,
  ColorSwatch,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@editx/ui";
import { Image, Palette } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
import { GraphicImageFill } from "../../panels/graphic-image-fill.component";
import { ImageControls } from "./image-controls.component";
import { PropertyPopover } from "./property-popover.component";
import { TextFormatControls } from "./text-format-controls.component";

interface BlockStyleControlsProps {
  engine: EditxEngine;
  blockId: number;
  blockType: string | undefined;
  styleEditable: boolean;
  contentReplaceable: boolean;
  run: (action: () => void) => void;
}

export const BlockStyleControls: React.FC<BlockStyleControlsProps> = (props) => {
  const { engine, blockId, blockType, styleEditable, contentReplaceable, run } = props;
  const fillColor = engine.block.getFillSolidColor(blockId);
  const strokeColor = engine.block.getStrokeColor(blockId);
  const opacity = engine.block.getOpacity(blockId);

  return (
    <>
      {blockType === "text" && (
        <TextFormatControls
          engine={engine}
          blockId={blockId}
          styleEditable={styleEditable}
          run={run}
        />
      )}
      {blockType === "graphic" && fillColor && (
        <div className="flex items-center gap-1.5 text-xs">
          {en.fill}
          <ColorSwatch
            aria-label={en.fillColor}
            value={colorToHex(fillColor)}
            disabled={!styleEditable}
            onChange={(event) =>
              run(() =>
                engine.block.setFillSolidColor(blockId, hexToColor(event.currentTarget.value)),
              )
            }
          />
        </div>
      )}
      {blockType === "graphic" && (
        <Select
          value={engine.block.getKind(blockId) || "rect"}
          disabled={!styleEditable}
          onValueChange={(value: string) =>
            run(() =>
              engine.block.setShapeGeometry(
                blockId,
                value === "rect"
                  ? { type: "rect" }
                  : value === "ellipse"
                    ? { type: "ellipse" }
                    : value === "polygon"
                      ? { type: "polygon", sides: 6 }
                      : { type: "star", points: 5, innerDiameter: 0.5 },
              ),
            )
          }
        >
          <SelectTrigger className="h-8 w-28" aria-label={en.shape}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(["rect", "ellipse", "polygon", "star"] as const).map((shape) => (
              <SelectItem key={shape} value={shape}>
                {shape === "rect"
                  ? en.rect
                  : shape === "ellipse"
                    ? en.ellipse
                    : shape === "polygon"
                      ? en.polygon
                      : en.star}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {(blockType === "graphic" || blockType === "image") && (
        <PropertyPopover
          label={blockType === "image" ? en.imageOptions : en.appearance}
          icon={
            blockType === "image" ? <Image className="h-4 w-4" /> : <Palette className="h-4 w-4" />
          }
        >
          {blockType === "graphic" && (
            <>
              <GraphicImageFill
                engine={engine}
                blockId={blockId}
                styleEditable={styleEditable}
                contentReplaceable={contentReplaceable}
                run={run}
              />
              <Button
                size="sm"
                variant={engine.block.isFillEnabled(blockId) ? "default" : "outline"}
                aria-pressed={engine.block.isFillEnabled(blockId)}
                disabled={!styleEditable}
                onClick={() =>
                  run(() =>
                    engine.block.setFillEnabled(blockId, !engine.block.isFillEnabled(blockId)),
                  )
                }
              >
                {en.fill}
              </Button>
              <Button
                size="sm"
                variant={engine.block.isStrokeEnabled(blockId) ? "default" : "outline"}
                aria-pressed={engine.block.isStrokeEnabled(blockId)}
                disabled={!styleEditable}
                onClick={() =>
                  run(() =>
                    engine.block.setStrokeEnabled(blockId, !engine.block.isStrokeEnabled(blockId)),
                  )
                }
              >
                {en.stroke}
              </Button>
            </>
          )}
          {blockType === "image" && (
            <ImageControls
              engine={engine}
              blockId={blockId}
              contentReplaceable={contentReplaceable}
              styleEditable={styleEditable}
              run={run}
            />
          )}
          {(blockType === "graphic" || blockType === "image") && strokeColor && (
            <div className="flex items-center gap-1.5 text-xs">
              {en.stroke}
              <ColorSwatch
                aria-label={en.strokeColor}
                value={colorToHex(strokeColor)}
                disabled={!styleEditable}
                onChange={(event) =>
                  run(() =>
                    engine.block.setStrokeColor(blockId, hexToColor(event.currentTarget.value)),
                  )
                }
              />
            </div>
          )}
          <Button
            size="sm"
            variant={engine.block.isShadowEnabled(blockId) ? "default" : "outline"}
            aria-pressed={engine.block.isShadowEnabled(blockId)}
            disabled={!styleEditable}
            onClick={() =>
              run(() =>
                engine.block.setShadowEnabled(blockId, !engine.block.isShadowEnabled(blockId)),
              )
            }
          >
            {en.shadow}
          </Button>
          <div className="flex items-center gap-1.5 text-xs">
            {en.opacity}
            <Input
              type="number"
              aria-label={en.opacity}
              className="w-16"
              min={0}
              max={100}
              defaultValue={Math.round(opacity * 100)}
              disabled={!styleEditable}
              key={`${blockId}-opacity-${opacity}`}
              onBlur={(event) => {
                const value = Number(event.currentTarget.value);
                if (Number.isFinite(value) && value >= 0 && value <= 100) {
                  run(() => engine.block.setOpacity(blockId, value / 100));
                }
              }}
            />
            %
          </div>
        </PropertyPopover>
      )}
    </>
  );
};
