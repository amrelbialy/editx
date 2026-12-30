import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { ColorSwatch, SwitchField } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { useTranslation } from "../../../properties/i18n-context";
import { GraphicImageFill } from "../graphic-image-fill.component";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";

interface FillSectionProps {
  engine: EditxEngine;
  blockId: number;
  styleEditable: boolean;
  contentReplaceable: boolean;
  run: (action: () => void) => void;
}

export const FillSection: React.FC<FillSectionProps> = (props) => {
  const { engine, blockId, styleEditable, contentReplaceable, run } = props;
  const { t } = useTranslation();
  const color = engine.block.getFillSolidColor(blockId);
  const fillId = engine.block.getFill(blockId);
  const fillKind = fillId === null ? null : engine.block.getKind(fillId);
  const enabled = engine.block.isFillEnabled(blockId);

  return (
    <InspectorSection
      label={en.fill}
      separator
      action={
        <SwitchField
          label={en.fill}
          hideLabel
          checked={enabled}
          disabled={!styleEditable}
          onChange={(next) => run(() => engine.block.setFillEnabled(blockId, next))}
        />
      }
    >
      {color && (
        <InspectorRow label={en.fillColor}>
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
        </InspectorRow>
      )}
      <PropertyLink panel="fill" label={t("inspector.fillSettings")} />
      {fillKind === "image" && (
        <GraphicImageFill
          engine={engine}
          blockId={blockId}
          styleEditable={styleEditable}
          contentReplaceable={contentReplaceable}
          run={run}
        />
      )}
    </InspectorSection>
  );
};
