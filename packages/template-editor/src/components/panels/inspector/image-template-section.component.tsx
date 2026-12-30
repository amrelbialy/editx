import type { EditxEngine, TemplateImageBindingProperty } from "@editx/engine";
import { Button, Input } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { InspectorRow } from "./inspector-row.component";
import { PlaceholderFields } from "./placeholder-fields.component";

interface ImageTemplateSectionProps {
  engine: EditxEngine;
  blockId: number;
  property: TemplateImageBindingProperty;
  run: (action: () => void) => void;
}

export const ImageTemplateSection: React.FC<ImageTemplateSectionProps> = (props) => {
  const { engine, blockId, property, run } = props;
  const placeholder = engine.template
    .listImagePlaceholders()
    .find((item) => item.blockId === blockId && item.property === property);
  const [key, setKey] = useState("");

  return (
    <div className="flex flex-col gap-2">
      <h4 className="font-medium text-sm">{en.imagePlaceholder}</h4>
      {placeholder ? (
        <PlaceholderFields engine={engine} placeholder={placeholder} run={run} />
      ) : (
        <>
          <InspectorRow label={en.placeholderKey}>
            <Input
              aria-label={en.placeholderKey}
              value={key}
              onChange={(event) => setKey(event.currentTarget.value)}
            />
          </InspectorRow>
          <Button
            size="sm"
            disabled={!key.trim()}
            onClick={() =>
              run(() =>
                engine.template.createImagePlaceholder({
                  key: key.trim(),
                  blockId,
                  property,
                  required: false,
                  acceptedMedia: { mimeTypes: ["image/*"] },
                  permissions: { replace: true, crop: true },
                }),
              )
            }
          >
            {en.imagePlaceholder}
          </Button>
        </>
      )}
    </div>
  );
};
