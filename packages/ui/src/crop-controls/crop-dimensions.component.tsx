import { Link, Unlink } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { cn } from "../cn.js";
import { IconButton } from "../icon-button/icon-button.component.js";
import { Input } from "../input/input.component.js";

export interface CropDimensionsProps {
  width: number;
  height: number;
  onWidthChange: (value: number) => void;
  onHeightChange: (value: number) => void;
  ratioLocked: boolean;
  /** When omitted, the ratio-lock toggle is hidden and the ratio stays fixed. */
  onToggleRatioLock?: () => void;
  commitOnBlur?: boolean;
  labels: {
    area: string;
    width: string;
    height: string;
    lockRatio: string;
    unlockRatio: string;
  };
}

/** Crop-area width/height inputs with the optional ratio-lock bracket. */
export const CropDimensions: React.FC<CropDimensionsProps> = (props) => {
  const {
    width,
    height,
    onWidthChange,
    onHeightChange,
    ratioLocked,
    onToggleRatioLock,
    commitOnBlur,
    labels,
  } = props;

  const [draft, setDraft] = useState<{ field: "width" | "height"; value: string } | null>(null);

  return (
    <div>
      <div className="text-fluid font-medium text-muted-foreground mb-2">{labels.area}</div>
      <div className="flex items-stretch gap-1.5">
        <div className="flex-1 flex flex-col gap-2">
          {(["width", "height"] as const).map((field) => (
            <Input
              key={field}
              type="number"
              min={1}
              label={labels[field]}
              aria-label={labels[field]}
              labelClassName="w-12"
              suffix="px"
              data-testid={`resize-${field}-input`}
              value={
                draft?.field === field ? draft.value : (field === "width" ? width : height) || ""
              }
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (commitOnBlur) setDraft({ field, value });
                else (field === "width" ? onWidthChange : onHeightChange)(Number(value));
              }}
              onBlur={(event) => {
                if (draft?.field !== field) return;
                const value = event.currentTarget.valueAsNumber;
                setDraft(null);
                if (!Number.isFinite(value)) return;
                const commit = field === "width" ? onWidthChange : onHeightChange;
                commit(Math.max(1, Math.round(value)));
              }}
              onKeyDown={(event) => {
                if (!commitOnBlur || event.key !== "Enter") return;
                event.preventDefault();
                event.currentTarget.blur();
              }}
            />
          ))}
        </div>

        {onToggleRatioLock && (
          <div className="relative flex shrink-0 items-center">
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute left-0 top-1/4 bottom-1/4 w-2 rounded-r-md border-y border-r transition-colors",
                ratioLocked ? "border-primary" : "border-border",
              )}
            />
            <IconButton
              label={ratioLocked ? labels.unlockRatio : labels.lockRatio}
              icon={
                ratioLocked ? (
                  <Link className="h-4 w-4 @5xl/editor:h-5 @5xl/editor:w-5" />
                ) : (
                  <Unlink className="h-4 w-4 @5xl/editor:h-5 @5xl/editor:w-5" />
                )
              }
              tooltipSide="left"
              onClick={onToggleRatioLock}
              aria-pressed={ratioLocked}
              data-testid="resize-ratio-lock"
              className={cn("ml-2", ratioLocked ? "text-primary" : "text-muted-foreground")}
            />
          </div>
        )}
      </div>
    </div>
  );
};
