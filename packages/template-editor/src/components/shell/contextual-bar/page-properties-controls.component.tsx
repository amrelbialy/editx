import { colorToHex, type EditxEngine, hexToColor } from "@editx/engine";
import { ColorSwatch, Input } from "@editx/ui";
import { PaintBucket, Ruler } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
import { PropertyPopover } from "./property-popover.component";

interface PagePropertiesControlsProps {
  engine: EditxEngine;
  pageId: number;
  run: (action: () => void) => void;
}

export const PagePropertiesControls: React.FC<PagePropertiesControlsProps> = (props) => {
  const { engine, pageId, run } = props;
  const page = engine.scene.getPageProperties(pageId);

  const pageDimension = (label: string, current: number, update: (value: number) => void) => (
    <Input
      type="number"
      aria-label={label}
      className="w-24"
      min={1}
      defaultValue={current}
      key={`${pageId}-${label}-${current}`}
      onBlur={(event) => {
        const value = Number(event.currentTarget.value);
        if (Number.isFinite(value) && value > 0) update(value);
      }}
    />
  );

  return (
    <>
      <div className="flex h-8 items-center gap-1.5 px-2.5 text-muted-foreground text-xs">
        <PaintBucket className="h-4 w-4" />
        {en.pageBackground}
        <ColorSwatch
          aria-label={en.pageBackground}
          value={colorToHex(page.backgroundColor)}
          onChange={(event) =>
            run(() =>
              engine.scene.setPageProperties(pageId, {
                backgroundColor: hexToColor(event.currentTarget.value),
              }),
            )
          }
        />
      </div>
      <PropertyPopover label={en.pageSize} icon={<Ruler className="h-4 w-4" />}>
        {pageDimension(en.pageWidth, page.width, (width) =>
          run(() => engine.block.setPageDimensions(pageId, width, page.height)),
        )}
        {pageDimension(en.pageHeight, page.height, (height) =>
          run(() => engine.block.setPageDimensions(pageId, page.width, height)),
        )}
      </PropertyPopover>
    </>
  );
};
