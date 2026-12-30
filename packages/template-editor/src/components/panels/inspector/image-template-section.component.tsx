import type { EditxEngine, TemplateImageBindingProperty, TemplateVariable } from "@editx/engine";
import { Button, Input } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { InspectorRow } from "./inspector-row.component";
import { PlaceholderFields } from "./placeholder-fields.component";
import { VariableSelect } from "./variable-select.component";

interface ImageTemplateSectionProps {
  engine: EditxEngine;
  blockId: number;
  property: TemplateImageBindingProperty;
  variables: readonly TemplateVariable[];
  run: (action: () => void) => void;
}

export const ImageTemplateSection: React.FC<ImageTemplateSectionProps> = (props) => {
  const { engine, blockId, property, variables, run } = props;
  const binding = engine.template.getImageBindingForTarget(blockId, property);
  const placeholder = engine.template
    .listImagePlaceholders()
    .find((item) => item.blockId === blockId && item.property === property);
  const [variableId, setVariableId] = useState(binding?.variableId ?? "");
  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  const toggleBinding = () => {
    if (binding) {
      run(() => engine.template.removeImageBinding(binding.id));
      return;
    }
    void engine.template
      .createImageBinding({ blockId, property, variableId })
      .catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)));
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        <h4 className="font-medium text-sm">{en.imageBinding}</h4>
        <InspectorRow label={binding ? en.boundVariable : en.variable}>
          <VariableSelect
            label={en.imageBinding}
            type="image"
            value={binding?.variableId ?? variableId}
            variables={variables}
            disabled={Boolean(binding)}
            onChange={setVariableId}
          />
        </InspectorRow>
        <Button
          className="self-end"
          size="sm"
          variant={binding ? "outline" : "default"}
          disabled={!binding && !variableId}
          onClick={toggleBinding}
        >
          {binding ? en.unbind : en.bind}
        </Button>
        {error && (
          <p role="alert" className="text-destructive text-xs">
            {error}
          </p>
        )}
      </div>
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
    </>
  );
};
