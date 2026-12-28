import { Button, cn, focusRing } from "@editx/ui";
import type React from "react";
import { en } from "../../i18n/en";

interface CanvasAreaProps {
  canvasRef: React.Ref<HTMLElement>;
  pageName?: string;
  onAddPage?: () => void;
  status: "loading" | "ready" | "error";
  error: Error | null;
  contextualBar?: React.ReactNode;
}

export const CanvasArea: React.FC<CanvasAreaProps> = (props) => {
  const { canvasRef, pageName, onAddPage, status, error, contextualBar } = props;
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-muted">
      {pageName && <p className="truncate px-3 py-1 text-center text-sm">{pageName}</p>}
      {contextualBar}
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
      {onAddPage && (
        <div className="flex justify-center p-2">
          <Button size="sm" variant="outline" onClick={onAddPage}>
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
