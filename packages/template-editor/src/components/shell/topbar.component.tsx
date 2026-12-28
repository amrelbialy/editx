import { Button, IconButton, Separator } from "@editx/ui";
import { FileText, Redo2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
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
  const groupClass =
    "flex items-stretch overflow-hidden rounded-lg border border-border bg-card shadow-sm divide-x divide-border";
  return (
    <div className="te-topbar" role="toolbar" aria-label={en.controls}>
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant={documentOpen ? "default" : "ghost"}
          className="h-8 gap-1.5 px-2.5 text-xs"
          aria-pressed={documentOpen}
          disabled={zoom.disabled}
          onClick={onDocument}
        >
          <FileText className="h-4 w-4" />
          {en.document}
        </Button>
        <Separator orientation="vertical" className="mx-1 h-6" />
        <div className={groupClass}>
          <IconButton
            className="h-8 w-8 rounded-none"
            disabled={zoom.disabled || !canUndo}
            onClick={onUndo}
            label={en.undo}
            icon={<Undo2 className="h-4 w-4" />}
          />
          <IconButton
            className="h-8 w-8 rounded-none"
            disabled={zoom.disabled || !canRedo}
            onClick={onRedo}
            label={en.redo}
            icon={<Redo2 className="h-4 w-4" />}
          />
        </div>
      </div>
      <div className="flex items-center gap-1">
        <div className={groupClass}>
          <IconButton
            className="h-8 w-8 rounded-none"
            disabled={zoom.disabled}
            onClick={zoom.onZoomOut}
            label={en.zoomOut}
            icon={<ZoomOut className="h-4 w-4" />}
          />
          <ZoomMenu {...zoom} />
          <IconButton
            className="h-8 w-8 rounded-none"
            disabled={zoom.disabled}
            onClick={zoom.onZoomIn}
            label={en.zoomIn}
            icon={<ZoomIn className="h-4 w-4" />}
          />
        </div>
        <Separator orientation="vertical" className="mx-1 h-6" />
        <SaveMenu disabled={zoom.disabled} />
      </div>
    </div>
  );
};
