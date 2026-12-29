import { Button, Tooltip, TooltipContent, TooltipTrigger } from "@editx/ui";
import { Image } from "lucide-react";
import type React from "react";
import type { AssetSourceItem } from "../../template-editor.types";

interface ImageResultsGridProps {
  items: readonly AssetSourceItem[];
  onSelect: (item: AssetSourceItem) => void;
}

function getRowSpan({ width, height }: AssetSourceItem): number {
  // A column is 20 grid units wide; reserve one extra row for the gap below each photo.
  const imageRows = width && height && width > 0 && height > 0 ? (20 * height) / width : 13;
  return Math.min(32, Math.max(10, Math.round(imageRows))) + 1;
}

export const ImageResultsGrid: React.FC<ImageResultsGridProps> = (props) => {
  const { items, onSelect } = props;
  return (
    <div className="@container">
      <div className="te-photo-grid grid grid-flow-row-dense grid-cols-2 gap-x-1.5">
        {items.map((item) => (
          <Tooltip key={item.id}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={item.label}
                className="h-auto min-h-0 w-full overflow-hidden rounded-lg bg-muted p-0 hover:opacity-90"
                style={{ gridRowEnd: `span ${getRowSpan(item)}` }}
                onClick={() => onSelect(item)}
              >
                {item.thumbnailUrl ? (
                  <img
                    src={item.thumbnailUrl}
                    alt=""
                    draggable={false}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <Image aria-hidden="true" className="size-8 text-muted-foreground" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-56">
              {item.label}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </div>
  );
};
