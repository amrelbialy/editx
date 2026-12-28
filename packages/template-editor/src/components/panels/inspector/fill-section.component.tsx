import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { Button, ColorSwatch, Section } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { GraphicImageFill } from "../graphic-image-fill.component";

interface FillSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  contentReplaceable: boolean;
  run: (action: () => void) => void;
}

export const FillSection: React.FC<FillSectionProps> = (props) => {
  const { engine, blockId, styleEditable, contentReplaceable, run } = props;
  const color = engine.block.getFillSolidColor(blockId);
  const fillId = engine.block.getFill(blockId);
  const fillKind = fillId === null ? null : engine.block.getKind(fillId);

  return (
    <Section label={en.fill} separator>
      <Button
        size="sm"
        variant={engine.block.isFillEnabled(blockId) ? "default" : "outline"}
        aria-label={en.fill}
        aria-pressed={engine.block.isFillEnabled(blockId)}
        disabled={!styleEditable}
        onClick={() =>
          run(() => engine.block.setFillEnabled(blockId, !engine.block.isFillEnabled(blockId)))
        }
      >
        {en.fill}
      </Button>
      {color && (
        <div className="flex items-center gap-2">
          <ColorSwatch
            aria-label={en.fillColor}
            value={colorToHex(color)}
            disabled={!styleEditable}
            onChange={(event) =>
              run(() =>
                engine.block.setFillSolidColor(blockId, hexToColor(event.currentTarget.value)),
              )
            }
          />
          <span className="text-muted-foreground text-xs">{en.fillColor}</span>
        </div>
      )}
      {fillKind === "image" && (
        <GraphicImageFill
          engine={engine}
          blockId={blockId}
          styleEditable={styleEditable}
          contentReplaceable={contentReplaceable}
          run={run}
        />
      )}
    </Section>
  );
};
