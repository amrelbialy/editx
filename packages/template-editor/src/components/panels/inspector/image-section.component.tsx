import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { useTranslation } from "../../../properties/i18n-context";
import { canCropLayer } from "../../../utils/can-crop-layer";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";

export const ImageSection: React.FC<{
  engine: EditxEngine;
  blockId: number;
  isImage: boolean;
}> = (props) => {
  const { engine, blockId, isImage } = props;
  const { t } = useTranslation();

  return (
    <InspectorSection label={t("block.image")} separator>
      {isImage && <PropertyLink panel="imageFill" label={t("inspector.imageSource")} />}
      {engine.editor.getCropEditTarget(blockId) && (
        <PropertyLink
          panel="crop"
          label={t("tools.crop")}
          disabled={!canCropLayer(engine, blockId)}
        />
      )}
      <PropertyLink panel="adjust" label={t("panel.adjustments")} />
      <PropertyLink panel="filter" label={t("panel.filters")} />
    </InspectorSection>
  );
};
