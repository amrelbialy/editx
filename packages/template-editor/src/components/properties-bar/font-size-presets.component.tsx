import { Button, cn, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@editx/ui";
import { ChevronDown } from "lucide-react";
import type React from "react";
import { useTranslation } from "../../properties/i18n-context";

interface FontSizePresetsProps {
  value: number;
  onSelect: (value: number) => void;
  className?: string;
}

const presets = [14, 16, 18, 21, 24, 28, 32, 36, 48, 54];

export const FontSizePresets: React.FC<FontSizePresetsProps> = (props) => {
  const { value, onSelect, className } = props;
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("block.fontSizePresets")}
          className={cn("shrink-0 text-muted-foreground", className)}
          data-text-toolbar
        >
          <ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto min-w-16 p-1" align="start" data-text-toolbar>
        <div className="flex flex-col gap-0.5">
          {presets.map((size) => (
            <Button
              key={size}
              variant="ghost"
              size="sm"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onSelect(size)}
              className={cn(
                "justify-start tabular-nums",
                Math.round(value) === size
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground",
              )}
            >
              {size}
            </Button>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
