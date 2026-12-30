import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { en } from "../../../i18n/en";
import { ImageTemplateSection } from "./image-template-section.component";
import { InspectorSection } from "./inspector-section.component";
import { TextBindingSection } from "./text-binding-section.component";

interface BindingSectionProps {
  engine: EditxEngine;
  blockId: number;
  blockType: string | undefined;
  run: (action: () => void) => void;
}

export const BindingSection: React.FC<BindingSectionProps> = (props) => {
  const { engine, blockId, blockType, run } = props;
  const variables = engine.template.listVariables();
  const fillId = blockType === "graphic" ? engine.block.getFill(blockId) : null;
  const imageProperty =
    blockType === "image"
      ? "imageSource"
      : fillId !== null && engine.block.getKind(fillId) === "image"
        ? "fillImageSource"
        : null;

  if (blockType !== "text" && !imageProperty) return null;

  return (
    <InspectorSection label={en.binding} hint={en.bindingHint} separator>
      {blockType === "text" && (
        <TextBindingSection engine={engine} blockId={blockId} variables={variables} run={run} />
      )}
      {imageProperty && (
        <ImageTemplateSection
          engine={engine}
          blockId={blockId}
          property={imageProperty}
          run={run}
        />
      )}
    </InspectorSection>
  );
};
