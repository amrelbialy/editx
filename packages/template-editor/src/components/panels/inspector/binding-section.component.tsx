import type { EditxEngine } from "@editx/engine";
import { Section } from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { ImageTemplateSection } from "./image-template-section.component";
import { PropertyBindingRow } from "./property-binding-row.component";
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
  const properties = engine.template.listBindableProperties(blockId);
  const fillId = blockType === "graphic" ? engine.block.getFill(blockId) : null;
  const imageProperty =
    blockType === "image"
      ? "imageSource"
      : fillId !== null && engine.block.getKind(fillId) === "image"
        ? "fillImageSource"
        : null;

  return (
    <>
      {blockType === "text" && (
        <TextBindingSection engine={engine} blockId={blockId} variables={variables} run={run} />
      )}
      {properties.length > 0 && (
        <Section label={en.binding} separator>
          {properties.map((property) => (
            <PropertyBindingRow
              key={property.property}
              engine={engine}
              blockId={blockId}
              property={property}
              variables={variables}
              run={run}
            />
          ))}
        </Section>
      )}
      {imageProperty && (
        <ImageTemplateSection
          engine={engine}
          blockId={blockId}
          property={imageProperty}
          variables={variables}
          run={run}
        />
      )}
    </>
  );
};
