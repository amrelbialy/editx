import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@editx/ui";
import { ChevronDown, Save } from "lucide-react";
import type React from "react";
import { en } from "../../i18n/en";

export const SaveMenu: React.FC<{ disabled: boolean }> = (props) => {
  const { disabled } = props;
  return (
    <div className="flex overflow-hidden rounded-lg shadow-sm">
      <Button size="sm" variant="default" className="h-8 gap-1.5 rounded-e-none px-3" disabled>
        <Save className="h-4 w-4" />
        {en.save}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant="default"
            className="h-8 w-8 rounded-s-none border-s border-primary-foreground/20 p-0"
            aria-label={en.saveOptions}
            disabled={disabled}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled>{en.savePending}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
