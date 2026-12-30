import type { EditxEngine } from "@editx/engine";
import { Button, SearchInput, Section } from "@editx/ui";
import { Plus } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { en } from "../../i18n/en";
import { ContentRecordPreview } from "./content-record-preview.component";
import { VariableCreateForm } from "./variable-create-form.component";
import { VariableListItem } from "./variable-list-item.component";
import { collectVariableUses } from "./variable-uses";
import { formatVariableValue } from "./variable-value";

interface VariablesPanelProps {
  engine: EditxEngine;
  run: (action: () => void) => void;
  onNavigate: (pageId: number, blockId: number) => void;
}

export const VariablesPanel: React.FC<VariablesPanelProps> = (props) => {
  const { engine, run, onNavigate } = props;
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const variables = engine.template.listVariables();
  const uses = collectVariableUses(engine);
  const term = query.trim().toLowerCase();
  const filtered = variables.filter((variable) =>
    [variable.key, variable.type, formatVariableValue(variable)].some((value) =>
      value.toLowerCase().includes(term),
    ),
  );

  return (
    <section aria-label={en.variables} className="flex flex-col gap-3 p-3">
      <Button
        size="sm"
        variant="outline"
        className="self-start gap-1.5"
        aria-expanded={creating}
        onClick={() => setCreating((current) => !current)}
      >
        <Plus aria-hidden="true" className="size-4" />
        {en.newVariable}
      </Button>
      {creating && (
        <Section label={en.addVariable}>
          <VariableCreateForm
            engine={engine}
            run={run}
            onCreated={() => {
              setCreating(false);
              setQuery("");
            }}
          />
        </Section>
      )}
      {variables.length > 0 && (
        <SearchInput
          ariaLabel={en.searchVariables}
          placeholder={en.searchVariables}
          clearLabel={en.clearSearch}
          value={query}
          onValueChange={setQuery}
        />
      )}
      <Section label={en.variables}>
        {filtered.length ? (
          filtered.map((variable) => (
            <VariableListItem
              key={variable.id}
              engine={engine}
              variable={variable}
              run={run}
              uses={uses.get(variable.id) ?? []}
              onNavigate={onNavigate}
            />
          ))
        ) : (
          <p className="text-muted-foreground text-sm">
            {variables.length ? en.noMatchingVariables : en.noVariables}
          </p>
        )}
      </Section>
      <ContentRecordPreview engine={engine} variables={variables} />
    </section>
  );
};
