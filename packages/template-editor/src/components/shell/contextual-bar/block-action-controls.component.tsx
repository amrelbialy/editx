import {
  Button,
  IconButton,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@editx/ui";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Lock,
  LockOpen,
  MoreHorizontal,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import type React from "react";
import type { useContextualActions } from "../../../hooks/use-contextual-actions";
import { en } from "../../../i18n/en";
import { PropertyPopover } from "./property-popover.component";

interface BlockActionControlsProps {
  actions: ReturnType<typeof useContextualActions>;
  onOpenInspector: () => void;
}

export const BlockActionControls: React.FC<BlockActionControlsProps> = (props) => {
  const { actions, onOpenInspector } = props;
  const locked =
    actions.selected.length > 0 && actions.selected.every(({ locked: value }) => value);
  const lockDisabled = actions.selected.length !== 1 || (locked && !actions.locallyLocked);
  return (
    <>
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
      <PropertyPopover
        label={en.actions}
        shortLabel={en.more}
        icon={<MoreHorizontal className="h-4 w-4" />}
      >
        <Button
          size="sm"
          variant="outline"
          disabled={!actions.can("movable")}
          onClick={actions.sendBackward}
        >
          <ChevronDown className="h-4 w-4" />
          {en.sendBackward}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!actions.can("movable")}
          onClick={actions.bringForward}
        >
          <ChevronUp className="h-4 w-4" />
          {en.bringForward}
        </Button>
        {actions.selected.length > 1 && (
          <Button size="sm" variant="outline" disabled={!actions.canGroup} onClick={actions.group}>
            {en.group}
          </Button>
        )}
        {actions.canUngroup && (
          <Button size="sm" variant="outline" onClick={actions.ungroup}>
            {en.ungroup}
          </Button>
        )}
      </PropertyPopover>
      <Separator orientation="vertical" className="mx-0.5 h-5" />
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 gap-1.5 px-2.5 text-muted-foreground text-xs"
              onClick={onOpenInspector}
              aria-label={en.openInspector}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden @6xl/editor:inline">{en.advanced}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{en.advanced}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </>
  );
};
