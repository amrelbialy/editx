import { Button } from "@editx/ui";
import type React from "react";
import { en } from "../../i18n/en";
import { SaveMenu } from "./save-menu.component";
import { ZoomMenu } from "./zoom-menu.component";

interface TopbarProps extends React.ComponentProps<typeof ZoomMenu> {
  canRedo: boolean;
  canUndo: boolean;
  documentOpen: boolean;
  onDocument: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export const Topbar: React.FC<TopbarProps> = (props) => {
  const { canRedo, canUndo, documentOpen, onDocument, onUndo, onRedo, ...zoom } = props;
  return (
    <div className="te-topbar flex-wrap" role="toolbar" aria-label={en.controls}>
      <Button
        size="sm"
        variant={documentOpen ? "default" : "outline"}
        aria-pressed={documentOpen}
        disabled={zoom.disabled}
        onClick={onDocument}
      >
        {en.document}
      </Button>
      <div className="te-controls flex-wrap">
        <Button size="sm" variant="ghost" disabled={zoom.disabled || !canUndo} onClick={onUndo}>
          {en.undo}
        </Button>
        <Button size="sm" variant="ghost" disabled={zoom.disabled || !canRedo} onClick={onRedo}>
          {en.redo}
        </Button>
        <ZoomMenu {...zoom} />
        <SaveMenu disabled={zoom.disabled} />
      </div>
    </div>
  );
};
