import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { ColorSwatch, SwitchField } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { useTranslation } from "../../../properties/i18n-context";
import { GraphicImageFill } from "../graphic-image-fill.component";
import { ImageVariableControl } from "./image-variable-control.component";
import { InspectorRow } from "./inspector-row.component";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";
import { PropertyVariableControl } from "./property-variable-control.component";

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
  const fillId = engine.block.getFill(blockId);
  const fillKind = fillId === null ? null : engine.block.getKind(fillId);
  const enabled = engine.block.isFillEnabled(blockId);
  const color = fillKind === "color" ? engine.block.getFillSolidColor(blockId) : null;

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
          <PropertyVariableControl
            engine={engine}
            blockId={blockId}
            property="fillColor"
            disabled={!styleEditable}
            run={run}
          >
            <ColorSwatch
              aria-label={en.fillColor}
              value={colorToHex(color)}
              disabled={!styleEditable}
              onChange={(event) => {
                const next = hexToColor(event.currentTarget.value);
                run(() => engine.block.setFillSolidColor(blockId, { ...next, a: color.a }));
              }}
            />
          </PropertyVariableControl>
        </InspectorRow>
      )}
      {fillKind === "gradient" && (
        <>
          <InspectorRow label={en.fillType}>
            <span className="rounded bg-muted px-2 py-1 text-xs">{t("fill.gradient")}</span>
          </InspectorRow>
          {styleEditable && (
            <p className="text-muted-foreground text-xs">{en.gradientBindingHint}</p>
          )}
        </>
      )}
      <PropertyLink panel="fill" label={t("inspector.fillSettings")} />
      {fillKind === "image" && (
        <ImageVariableControl
          engine={engine}
          blockId={blockId}
          property="fillImageSource"
          disabled={!styleEditable || !contentReplaceable}
          run={run}
        >
          <GraphicImageFill
            engine={engine}
            blockId={blockId}
            styleEditable={styleEditable}
            contentReplaceable={contentReplaceable}
            run={run}
          />
        </ImageVariableControl>
      )}
    </InspectorSection>
  );
};
