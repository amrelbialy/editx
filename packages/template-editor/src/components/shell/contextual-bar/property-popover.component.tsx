import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@editx/ui";
import type React from "react";

interface PropertyPopoverProps {
  label: string;
  icon?: React.ReactNode;
  shortLabel?: string;
  children: React.ReactNode;
}

export const PropertyPopover: React.FC<PropertyPopoverProps> = (props) => {
  const { label, icon, shortLabel, children } = props;
  return (
    <Popover>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                aria-label={label}
                className="h-8 shrink-0 gap-1.5 px-2.5 text-muted-foreground text-xs"
              >
                {icon}
                <span className="hidden @6xl/editor:inline">{shortLabel ?? label}</span>
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom">{shortLabel ?? label}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <PopoverContent
        align="start"
        side="bottom"
        className="max-w-[min(24rem,calc(100vw-2rem))] p-3"
      >
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </PopoverContent>
    </Popover>
  );
};
