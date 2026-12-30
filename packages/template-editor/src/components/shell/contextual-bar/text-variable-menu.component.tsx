import type { EditxEngine } from "@editx/engine";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@editx/ui";
import { Braces } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
import { insertTextVariable, type TextVariableRange } from "../../../utils/insert-text-variable";

interface TextVariableMenuProps {
  engine: EditxEngine;
  blockId: number;
  range: TextVariableRange;
  run: (action: () => void) => void;
}

export const TextVariableMenu: React.FC<TextVariableMenuProps> = (props) => {
  const { engine, blockId, range, run } = props;
  if (
    engine.template.getBindingForBlock(blockId) ||
    engine.template.getInlineTextBindingForBlock(blockId)
  )
    return null;
  const variables = engine.template.listVariables().filter(({ type }) => type === "text");
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5" data-text-toolbar>
          <Braces className="size-4" aria-hidden="true" />
          {en.insertVariable}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {variables.length ? (
          variables.map((variable) => (
            <DropdownMenuItem
              key={variable.id}
              onSelect={() =>
                run(() => {
                  if (!engine.block.getTextEditingSession(blockId))
                    throw new Error(en.textBindingSelectionChanged);
                  insertTextVariable(engine, blockId, range, variable.id);
                })
              }
            >
              {variable.key}
            </DropdownMenuItem>
          ))
        ) : (
          <DropdownMenuItem disabled>{en.createTextVariableHint}</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
