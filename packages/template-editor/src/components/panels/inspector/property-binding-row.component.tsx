import type { EditxEngine, TemplateBindablePropertyInfo, TemplateVariable } from "@editx/engine";
import { Button } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { InspectorRow } from "./inspector-row.component";
import { VariableSelect } from "./variable-select.component";

interface PropertyBindingRowProps {
  engine: EditxEngine;
  blockId: number;
  property: TemplateBindablePropertyInfo;
  variables: readonly TemplateVariable[];
  run: (action: () => void) => void;
}

export const PropertyBindingRow: React.FC<PropertyBindingRowProps> = (props) => {
  const { engine, blockId, property, variables, run } = props;
  const binding = engine.template.getPropertyBindingForTarget(blockId, property.property);
  const [variableId, setVariableId] = useState(binding?.variableId ?? "");
  const label = en.propertyName(property.property);

  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-border p-2">
      <h5 className="font-medium text-sm">{label}</h5>
      <InspectorRow label={binding ? en.boundVariable : en.variable}>
        <VariableSelect
          label={`${label} ${en.variables}`}
          type={property.variableType}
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
        onClick={() =>
          run(() => {
            if (binding) engine.template.removePropertyBinding(binding.id);
            else
              engine.template.createPropertyBinding({
                blockId,
                property: property.property,
                variableId,
              });
          })
        }
      >
        {binding ? en.unbind : en.bind}
      </Button>
    </div>
  );
};
