import { Button } from "@editx/ui";
import type React from "react";

interface EditorTopBarProps {
  canRedo: boolean;
  canUndo: boolean;
  zoom: number;
  disabled: boolean;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onZoomIn: () => void;
  onFit: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export const EditorTopBar: React.FC<EditorTopBarProps> = (props) => {
  const {
    canRedo,
    canUndo,
    zoom,
    disabled,
    onZoomOut,
    onResetZoom,
    onZoomIn,
    onFit,
    onUndo,
    onRedo,
  } = props;

  return (
    <div className="te-topbar" role="toolbar" aria-label="Template editor controls">
      <strong className="te-title">Template editor</strong>
      <div className="te-controls">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Zoom out"
          disabled={disabled}
          onClick={onZoomOut}
        >
          −
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Reset zoom"
          disabled={disabled}
          onClick={onResetZoom}
        >
          {Math.round(zoom * 100)}%
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Zoom in"
          disabled={disabled}
          onClick={onZoomIn}
        >
          +
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onFit}>
          Fit
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !canUndo}
          onClick={onUndo}
        >
          Undo
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !canRedo}
          onClick={onRedo}
        >
          Redo
        </Button>
      </div>
    </div>
  );
};
