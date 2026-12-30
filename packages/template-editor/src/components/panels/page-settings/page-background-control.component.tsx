import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import {
  Button,
  ColorPicker,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
  toOpaqueHexColor,
} from "@editx/ui";
import type React from "react";
import { en } from "../../../i18n/en";
import { useConfig } from "../../../properties/config-context";
import { isPropertyDrivenByVariable } from "../../../utils/variable-binding-state";

interface PageBackgroundControlProps {
  engine: EditxEngine;
  pageId: number;
  run: (action: () => void) => void;
  compact?: boolean;
}

export const PageBackgroundControl: React.FC<PageBackgroundControlProps> = (props) => {
  const { engine, pageId, run, compact } = props;

  const config = useConfig();
  const color = colorToHex(engine.scene.getPageProperties(pageId).backgroundColor);
  const bound = isPropertyDrivenByVariable(engine, pageId, "fillColor");

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label={en.pageBackground}
          size="sm"
          disabled={bound || !engine.block.getEffectiveCapabilities(pageId).styleEditable}
          variant={compact ? "ghost" : "outline"}
          className={cn("h-8 gap-1.5 px-2", compact && "text-muted-foreground text-xs")}
        >
          <span
            aria-hidden
            className="size-5 shrink-0 rounded border border-muted-foreground"
            style={{ backgroundColor: color }}
          />
          {compact ? en.color : toOpaqueHexColor(color).toUpperCase()}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={en.pageBackground} align="end" className="w-80 p-3">
        <ColorPicker
          color={color}
          swatches={config.colors}
          onChange={(value) =>
            run(() =>
              engine.scene.setPageProperties(pageId, { backgroundColor: hexToColor(value) }),
            )
          }
        />
      </PopoverContent>
    </Popover>
  );
};
