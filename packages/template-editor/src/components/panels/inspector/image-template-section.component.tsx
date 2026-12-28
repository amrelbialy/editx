import type { EditxEngine, TemplateImageBindingProperty, TemplateVariable } from "@editx/engine";
import { Button, Input, Section } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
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
    <Section label={en.imageBinding} separator>
      <VariableSelect
        label={en.imageBinding}
        type="image"
        value={binding?.variableId ?? variableId}
        variables={variables}
        disabled={Boolean(binding)}
        onChange={setVariableId}
      />
      <Button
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
      <div className="mt-2 flex flex-col gap-2">
        <span className="font-medium text-xs">{en.imagePlaceholder}</span>
        {placeholder ? (
          <PlaceholderFields engine={engine} placeholder={placeholder} run={run} />
        ) : (
          <>
            <Input
              aria-label={en.placeholderKey}
              placeholder={en.placeholderKey}
              value={key}
              onChange={(event) => setKey(event.currentTarget.value)}
            />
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
    </Section>
  );
};
