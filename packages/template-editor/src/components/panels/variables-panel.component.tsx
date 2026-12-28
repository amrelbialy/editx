import type { EditxEngine } from "@editx/engine";
import { Section } from "@editx/ui";
import type React from "react";
import { en } from "../../i18n/en";
import { ContentRecordPreview } from "./content-record-preview.component";
import { VariableCreateForm } from "./variable-create-form.component";
import { VariableRow } from "./variable-row.component";

interface VariablesPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
}

export const VariablesPanel: React.FC<VariablesPanelProps> = (props) => {
  const { engine, run } = props;
  const variables = engine.template.listVariables();

  return (
    <section aria-label={en.variables} className="flex flex-col gap-3 p-3">
      <Section label={en.addVariable}>
        <VariableCreateForm engine={engine} run={run} />
      </Section>
      <Section label={en.variables} separator>
        {variables.length ? (
          variables.map((variable) => (
            <VariableRow key={variable.id} engine={engine} variable={variable} run={run} />
          ))
        ) : (
          <p className="text-muted-foreground text-sm">{en.noVariables}</p>
        )}
      </Section>
      <ContentRecordPreview engine={engine} variables={variables} />
    </section>
  );
};
