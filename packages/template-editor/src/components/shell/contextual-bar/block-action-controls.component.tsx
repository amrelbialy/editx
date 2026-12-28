import { Button } from "@editx/ui";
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
      <Button
        size="sm"
        variant="outline"
        disabled={!actions.can("duplicatable")}
        onClick={actions.duplicate}
      >
        {en.duplicate}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={!actions.can("deletable")}
        onClick={actions.delete}
      >
        {en.delete}
      </Button>
      <PropertyPopover label={en.actions}>
        <Button size="sm" variant="outline" disabled={lockDisabled} onClick={actions.toggleLock}>
          {actions.locallyLocked ? en.unlock : en.lock}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!actions.can("movable")}
          onClick={actions.sendBackward}
        >
          {en.sendBackward}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!actions.can("movable")}
          onClick={actions.bringForward}
        >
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
      <Button size="sm" variant="ghost" onClick={onOpenInspector} aria-label={en.openInspector}>
        {en.more}
      </Button>
    </>
  );
};
