import type { EditxEngine, TemplateVariable } from "@editx/engine";
import { Button, cn } from "@editx/ui";
import { ChevronDown } from "lucide-react";
import type React from "react";
import { useId, useState } from "react";
import { en } from "../../i18n/en";
import { VariableRow } from "./variable-row.component";
import type { VariableUse } from "./variable-uses";
import { VariableUses } from "./variable-uses.component";
import { formatVariableValue } from "./variable-value";

interface VariableListItemProps {
  engine: EditxEngine;
  variable: TemplateVariable;
  uses: readonly VariableUse[];
  run: (action: () => void) => void;
  onNavigate: (pageId: number, blockId: number) => void;
}

export const VariableListItem: React.FC<VariableListItemProps> = (props) => {
  const { engine, variable, uses, run, onNavigate } = props;
  const detailsId = useId();
  const [expanded, setExpanded] = useState(false);
  const value = formatVariableValue(variable);

  return (
    <article className="rounded-md border border-border">
      <div className="flex items-center gap-1.5 p-1.5">
        <Button
          variant="ghost"
          aria-expanded={expanded}
          aria-controls={expanded ? detailsId : undefined}
          aria-label={en.editVariable(variable.key)}
          className="h-auto min-w-0 flex-1 justify-between gap-1.5 px-2 py-1"
          onClick={() => setExpanded((current) => !current)}
        >
          <span className="grid min-w-0 gap-1 text-start">
            <span className="truncate">{variable.key}</span>
            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <span className="shrink-0 rounded bg-muted px-1.5">{variable.type}</span>
              <span className="min-w-0 truncate">{value || en.variableValueUnset}</span>
            </span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn("size-4 shrink-0", expanded && "rotate-180")}
          />
        </Button>
        <VariableUses variableKey={variable.key} uses={uses} onNavigate={onNavigate} />
      </div>
      {expanded && (
        <div id={detailsId} className="border-border border-t p-2">
          <VariableRow engine={engine} variable={variable} run={run} />
        </div>
      )}
    </article>
  );
};
