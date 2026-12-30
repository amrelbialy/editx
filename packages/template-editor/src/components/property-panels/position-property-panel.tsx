import { cn, Tooltip, TooltipContent, TooltipTrigger } from "@editx/ui";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  ChevronUp,
} from "lucide-react";
import type React from "react";

interface PositionPropertyPanelProps {
  onBringForward?: () => void;
  onSendBackward?: () => void;
  onBringToFront?: () => void;
  onSendToBack?: () => void;
  onAlign?: (direction: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;
}

export const PositionPropertyPanel: React.FC<PositionPropertyPanelProps> = (props) => {
  const { onBringForward, onSendBackward, onBringToFront, onSendToBack, onAlign } = props;
  return (
    <div className="flex flex-col gap-4">
      {/* Move (z-order) */}
      {(onBringForward || onSendBackward || onBringToFront || onSendToBack) && (
        <div className="flex flex-col gap-1.5">
          <span className="text-fluid font-medium text-muted-foreground">Move</span>
          <div className="flex gap-1">
            <ZOrderButton
              icon={<ChevronsUp className="h-4 w-4" />}
              label="Bring to Front"
              onClick={onBringToFront}
            />
            <ZOrderButton
              icon={<ChevronUp className="h-4 w-4" />}
              label="Bring Forward"
              onClick={onBringForward}
            />
            <ZOrderButton
              icon={<ChevronDown className="h-4 w-4" />}
              label="Send Backward"
              onClick={onSendBackward}
            />
            <ZOrderButton
              icon={<ChevronsDown className="h-4 w-4" />}
              label="Send to Back"
              onClick={onSendToBack}
            />
          </div>
        </div>
      )}

      {/* Align to Page */}
      {onAlign && (
        <div className="flex flex-col gap-1.5">
          <span className="text-fluid font-medium text-muted-foreground">Align to Page</span>
          <div className="grid grid-cols-3 gap-1">
            <ZOrderButton
              icon={<AlignStartVertical className="h-4 w-4" />}
              label="Align Left"
              onClick={() => onAlign("left")}
            />
            <ZOrderButton
              icon={<AlignCenterVertical className="h-4 w-4" />}
              label="Align Center"
              onClick={() => onAlign("center")}
            />
            <ZOrderButton
              icon={<AlignEndVertical className="h-4 w-4" />}
              label="Align Right"
              onClick={() => onAlign("right")}
            />
            <ZOrderButton
              icon={<AlignStartHorizontal className="h-4 w-4" />}
              label="Align Top"
              onClick={() => onAlign("top")}
            />
            <ZOrderButton
              icon={<AlignCenterHorizontal className="h-4 w-4" />}
              label="Align Middle"
              onClick={() => onAlign("middle")}
            />
            <ZOrderButton
              icon={<AlignEndHorizontal className="h-4 w-4" />}
              label="Align Bottom"
              onClick={() => onAlign("bottom")}
            />
          </div>
        </div>
      )}
    </div>
  );
};

const ZOrderButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}> = ({ icon, label, onClick }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={cn(
          "flex items-center justify-center h-8 w-8 rounded-md transition-colors",
          onClick
            ? "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            : "text-muted-foreground/40 cursor-not-allowed",
        )}
      >
        {icon}
      </button>
    </TooltipTrigger>
    <TooltipContent side="bottom">{label}</TooltipContent>
  </Tooltip>
);
