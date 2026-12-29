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
  canFitSelection: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onAutoFit: () => void;
  onFitSelection: () => void;
  onZoomPreset: (zoom: number) => void;
}

const shortcutClass = "ml-auto text-muted-foreground text-xs";

export const ZoomMenu: React.FC<ZoomMenuProps> = (props) => {
  const {
    zoom,
    disabled,
    canFitSelection,
    onZoomIn,
    onZoomOut,
    onFit,
    onAutoFit,
    onFitSelection,
    onZoomPreset,
  } = props;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 min-w-12 gap-0.5 rounded-none text-xs"
          disabled={disabled}
          aria-label={en.zoomOptions}
        >
          {Math.round(zoom * 100)}%
          <ChevronUp className="h-3 w-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={onAutoFit}>{en.autoFit}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onFit}>{en.fit}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onFitSelection} disabled={!canFitSelection}>
          {en.fitSelection}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onZoomPreset(2)}>{en.zoomPreset(200)}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onZoomPreset(1)}>
          <span className="flex-1">{en.zoomPreset(100)}</span>
          <kbd className={shortcutClass}>⇧2</kbd>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onZoomPreset(0.5)}>{en.zoomPreset(50)}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onZoomIn}>
          <ZoomIn className="mr-2 h-4 w-4" />
          <span className="flex-1">{en.zoomIn}</span>
          <kbd className={shortcutClass}>+</kbd>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onZoomOut}>
          <ZoomOut className="mr-2 h-4 w-4" />
          <span className="flex-1">{en.zoomOut}</span>
          <kbd className={shortcutClass}>-</kbd>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
