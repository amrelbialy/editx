import { Button, Popover, PopoverContent, PopoverTrigger } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { en } from "../../i18n/en";
import type { VariableUse } from "./variable-uses";

interface VariableUsesProps {
  variableKey: string;
  uses: readonly VariableUse[];
  onNavigate: (pageId: number, blockId: number) => void;
}

export const VariableUses: React.FC<VariableUsesProps> = (props) => {
  const { variableKey, uses, onNavigate } = props;
  const [open, setOpen] = useState(false);
  if (!uses.length)
    return <span className="text-muted-foreground text-xs">{en.variableUses(0)}</span>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          aria-label={`${variableKey}: ${en.variableUses(uses.length)}`}
        >
          {en.variableUses(uses.length)}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={`${variableKey}: ${en.variableUseList}`}
        className="flex max-h-56 w-64 flex-col gap-1.5 overflow-y-auto p-3"
      >
        {uses.map(({ pageId, blockId, label }) => (
          <Button
            key={blockId}
            size="sm"
            variant="ghost"
            className="justify-start"
            onClick={() => {
              onNavigate(pageId, blockId);
              setOpen(false);
            }}
          >
            <span className="truncate">{label}</span>
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
};
