import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@editx/ui";
import { ChevronUp, ZoomIn, ZoomOut } from "lucide-react";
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
        <Button
          size="sm"
          variant="ghost"
          className="h-8 min-w-14 gap-1 rounded-none px-2 text-xs"
          disabled={disabled}
          aria-label={en.zoom}
        >
          {Math.round(zoom * 100)}%
          <ChevronUp className="h-3 w-3 opacity-60" />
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
        <DropdownMenuItem onSelect={onZoomIn}>
          <ZoomIn className="mr-2 h-4 w-4" />
          {en.zoomIn}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onZoomOut}>
          <ZoomOut className="mr-2 h-4 w-4" />
          {en.zoomOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
