import { Button, cn, focusRing } from "@editx/ui";
import { Plus } from "lucide-react";
import type React from "react";
import { en } from "../../i18n/en";

interface CanvasAreaProps {
  canvasRef: React.Ref<HTMLElement>;
  textOverlayHost: React.Ref<HTMLDivElement>;
  pageLabels?: React.ReactNode;
  onAddPage?: () => void;
  status: "loading" | "ready" | "error";
  error: Error | null;
  contextualBar?: React.ReactNode;
  blockActions?: React.ReactNode;
}

export const CanvasArea: React.FC<CanvasAreaProps> = (props) => {
  const {
    canvasRef,
    textOverlayHost,
    pageLabels,
    onAddPage,
    status,
    error,
    contextualBar,
    blockActions,
  } = props;
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-muted">
      <div className="relative mt-12 flex min-h-0 flex-1">
        <section
          ref={canvasRef}
          className={cn("te-canvas-viewport", focusRing)}
          data-testid="canvas-viewport"
          tabIndex={status === "ready" ? 0 : -1}
          aria-label={en.canvas}
          onPointerDown={(event) => {
            if (event.target instanceof HTMLCanvasElement) {
              event.currentTarget.focus({ preventScroll: true });
            }
          }}
        />
        <div ref={textOverlayHost} className="pointer-events-none absolute inset-0" />
        {pageLabels}
        {blockActions}
      </div>
      {contextualBar}
      {onAddPage && (
        <div className="flex justify-center p-2">
          <Button size="sm" variant="outline" onClick={onAddPage}>
            <Plus className="h-4 w-4" />
            {en.addPage}
          </Button>
        </div>
      )}
      {status === "loading" && (
        <div className="te-surface" role="status">
          {en.loading}
        </div>
      )}
      {status === "error" && (
        <div className="te-surface te-error" role="alert">
          {error?.message ?? en.initializationFailed}
        </div>
      )}
    </div>
  );
};
