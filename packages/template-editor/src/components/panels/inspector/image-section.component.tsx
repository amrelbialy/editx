import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { useTranslation } from "../../../properties/i18n-context";
import { canCropLayer } from "../../../utils/can-crop-layer";
import { ImageVariableControl } from "./image-variable-control.component";
import { InspectorSection } from "./inspector-section.component";
import { PropertyLink } from "./property-link.component";

export const ImageSection: React.FC<{
  engine: EditxEngine;
  blockId: number;
  isImage: boolean;
  run: (action: () => void) => void;
}> = (props) => {
  const { engine, blockId, isImage, run } = props;
  const { t } = useTranslation();
  const { contentReplaceable } = engine.block.getEffectiveCapabilities(blockId);

  return (
    <InspectorSection label={t("block.image")} separator>
      {isImage && (
        <ImageVariableControl
          engine={engine}
          blockId={blockId}
          property="imageSource"
          disabled={!contentReplaceable}
          run={run}
        >
          <PropertyLink panel="imageFill" label={t("inspector.imageSource")} />
        </ImageVariableControl>
      )}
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
