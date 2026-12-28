import type { EditxEngine } from "@editx/engine";
import { Button, Input } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";

interface ImageControlsProps {
  engine: EditxEngine;
  blockId: number;
  contentReplaceable: boolean;
  styleEditable: boolean;
  run: (action: () => void) => void;
}

export const ImageControls: React.FC<ImageControlsProps> = (props) => {
  const { engine, blockId, contentReplaceable, styleEditable, run } = props;
  const source = engine.block.getImageSource(blockId);
  const url = source.type === "url" ? source.url : "";
  const canCrop = engine.block.supportsCrop(blockId);

  return (
    <div className="flex items-center gap-1.5 border-border border-e pe-2">
      <Input
        type="url"
        aria-label={en.replaceImageUrl}
        className="w-40"
        placeholder={en.replaceImageUrl}
        defaultValue={url}
        key={`${blockId}-source-${url}`}
        disabled={!contentReplaceable}
        onBlur={(event) => {
          const nextUrl = event.currentTarget.value.trim();
          if (nextUrl && nextUrl !== url && event.currentTarget.validity.valid) {
            run(() => engine.block.setImageSource(blockId, { type: "url", url: nextUrl }));
          }
        }}
      />
      {canCrop && (
        <>
          <Input
            type="range"
            aria-label={en.cropScale}
            className="w-24"
            min={0.1}
            max={4}
            step={0.1}
            defaultValue={engine.block.getCropScaleRatio(blockId)}
            key={`${blockId}-crop-${engine.block.getCropScaleRatio(blockId)}`}
            disabled={!styleEditable}
            onChange={(event) =>
              run(() => engine.block.setCropScaleRatio(blockId, Number(event.currentTarget.value)))
            }
          />
          <Button
            size="sm"
            variant="outline"
            aria-label={en.flipImage}
            onClick={() => run(() => engine.block.flipCropHorizontal(blockId))}
          >
            ⇔
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => run(() => engine.block.resetCrop(blockId))}
          >
            {en.resetCrop}
          </Button>
        </>
      )}
    </div>
  );
};
