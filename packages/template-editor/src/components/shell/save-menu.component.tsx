import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@editx/ui";
import type React from "react";
import { en } from "../../i18n/en";

export const SaveMenu: React.FC<{ disabled: boolean }> = (props) => {
  const { disabled } = props;
  return (
    <div className="flex">
      <Button size="sm" variant="outline" className="rounded-e-none" disabled>
        {en.save}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant="outline"
            className="rounded-s-none border-s-0"
            aria-label={en.saveOptions}
            disabled={disabled}
          >
            <span aria-hidden="true">⌄</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled>{en.savePending}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
