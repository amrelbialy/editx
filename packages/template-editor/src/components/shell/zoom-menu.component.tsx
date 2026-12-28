import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@editx/ui";
import type React from "react";
import { en } from "../../i18n/en";

interface ZoomMenuProps {
  zoom: number;
  disabled: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onAutoFit: () => void;
  onZoomPreset: (zoom: number) => void;
}

export const ZoomMenu: React.FC<ZoomMenuProps> = (props) => {
  const { zoom, disabled, onZoomIn, onZoomOut, onFit, onAutoFit, onZoomPreset } = props;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" disabled={disabled} aria-label={en.zoom}>
          {Math.round(zoom * 100)}%
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onAutoFit}>{en.autoFit}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onFit}>{en.fit}</DropdownMenuItem>
        <DropdownMenuSeparator />
        {[0.5, 1, 2].map((preset) => (
          <DropdownMenuItem key={preset} onSelect={() => onZoomPreset(preset)}>
            {preset * 100}%
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onZoomIn}>{en.zoomIn}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onZoomOut}>{en.zoomOut}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
