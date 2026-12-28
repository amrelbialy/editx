import { Button, Popover, PopoverContent, PopoverTrigger } from "@editx/ui";
import type React from "react";

interface PropertyPopoverProps {
  label: string;
  children: React.ReactNode;
}

export const PropertyPopover: React.FC<PropertyPopoverProps> = (props) => {
  const { label, children } = props;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost" aria-label={label} className="shrink-0 px-2.5 text-xs">
          {label}
        </Button>
      </PopoverTrigger>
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
