import { Button, IconButton, Separator } from "@editx/ui";
import { ChevronDown, ChevronUp, Copy, Lock, LockOpen, MoreHorizontal, Trash2 } from "lucide-react";
import type React from "react";
import type { useContextualActions } from "../../../hooks/use-contextual-actions";
import { en } from "../../../i18n/en";
import { PropertyPopover } from "./property-popover.component";

interface BlockActionControlsProps {
  actions: ReturnType<typeof useContextualActions>;
}

export const BlockActionControls: React.FC<BlockActionControlsProps> = (props) => {
  const { actions } = props;
  const locked =
    actions.selected.length > 0 && actions.selected.every(({ locked: value }) => value);
  const lockDisabled = actions.selected.length !== 1 || (locked && !actions.locallyLocked);
  return (
    <section
      aria-label={en.actions}
      className="te-scrollbar-none flex h-9 items-center gap-0.5 overflow-x-auto rounded-2xl border border-border bg-card/95 px-1.5 shadow-lg backdrop-blur-sm [&>*]:shrink-0"
    >
      <IconButton
        label={en.bringForward}
        icon={<ChevronUp className="size-4" />}
        className="size-8 text-muted-foreground"
        disabled={!actions.can("movable")}
        onClick={actions.bringForward}
      />
      <IconButton
        label={en.sendBackward}
        icon={<ChevronDown className="size-4" />}
        className="size-8 text-muted-foreground"
        disabled={!actions.can("movable")}
        onClick={actions.sendBackward}
      />
      <Separator orientation="vertical" className="mx-0.5 h-5" />
      <IconButton
        label={en.duplicate}
        icon={<Copy className="h-4 w-4" />}
        className="h-8 w-8 text-muted-foreground"
        disabled={!actions.can("duplicatable")}
        onClick={actions.duplicate}
      />
      <IconButton
        label={en.delete}
        icon={<Trash2 className="h-4 w-4" />}
        className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
        disabled={!actions.can("deletable")}
        onClick={actions.delete}
      />
      <IconButton
        label={actions.locallyLocked ? en.unlock : en.lock}
        icon={
          actions.locallyLocked ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />
        }
        className="h-8 w-8 text-muted-foreground"
        aria-pressed={locked}
        disabled={lockDisabled}
        onClick={actions.toggleLock}
      />
      {(actions.selected.length > 1 || actions.canUngroup) && (
        <PropertyPopover label={en.more} icon={<MoreHorizontal className="size-4" />}>
          {actions.selected.length > 1 && (
            <Button
              size="sm"
              variant="outline"
              disabled={!actions.canGroup}
              onClick={actions.group}
            >
              {en.group}
            </Button>
          )}
          {actions.canUngroup && (
            <Button size="sm" variant="outline" onClick={actions.ungroup}>
              {en.ungroup}
            </Button>
          )}
        </PropertyPopover>
      )}
    </section>
  );
};
