import {
  Button,
  cn,
  focusRing,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@editx/ui";
import type React from "react";
import type { DockEntry } from "../../config/default-config";
import { en } from "../../i18n/en";

interface DockProps {
  entries: readonly DockEntry[];
  active: DockEntry["id"] | null;
  activeTriggerRef?: React.Ref<HTMLButtonElement>;
  disabled: boolean;
  onToggle: (id: DockEntry["id"]) => void;
}

export const Dock: React.FC<DockProps> = (props) => {
  const { entries, active, activeTriggerRef, disabled, onToggle } = props;

  return (
    <TooltipProvider>
      <nav
        aria-label={en.dock}
        className="order-last flex shrink-0 items-center justify-around overflow-x-auto border-border border-t bg-card px-1 py-1 @3xl/editor:order-first @3xl/editor:w-20 @3xl/editor:flex-col @3xl/editor:justify-start @3xl/editor:gap-0.5 @3xl/editor:overflow-x-visible @3xl/editor:overflow-y-auto @3xl/editor:border-t-0 @3xl/editor:border-r @3xl/editor:bg-sidebar @3xl/editor:px-1.5 @3xl/editor:py-2"
      >
        {entries.map(({ id, label, icon: Icon }) => {
          const selected = active === id;
          return (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <Button
                  ref={selected ? activeTriggerRef : undefined}
                  variant="ghost"
                  className={cn(
                    "flex min-w-10 cursor-pointer flex-col items-center justify-center rounded-md px-1.5 py-1.5 text-muted-foreground transition-colors hover:bg-primary/8 hover:text-foreground @3xl/editor:h-[58px] @3xl/editor:w-16 @3xl/editor:px-1 @3xl/editor:py-0",
                    focusRing,
                    selected && "bg-primary/12 text-primary shadow-sm hover:bg-primary/12",
                  )}
                  aria-pressed={selected}
                  aria-label={label}
                  disabled={disabled}
                  onClick={() => onToggle(id)}
                >
                  <Icon className="h-5 w-5" />
                  <span className="mt-0.5 text-[10px] leading-none @3xl/editor:mt-1 @5xl/editor:text-xs">
                    {label}
                  </span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" className="hidden @3xl/editor:block">
                {label}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
    </TooltipProvider>
  );
};
