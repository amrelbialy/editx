import { Button, themeToCssVariables } from "@editx/ui";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createTemplateEditorGeneration, type EditorSnapshot } from "./lifecycle";
import type { TemplateEditorLifecycleOptions, TemplateEditorProps } from "./template-editor.types";

type EditorStatus = "loading" | "ready" | "error";

const initialSnapshot: EditorSnapshot = { canRedo: false, canUndo: false, zoom: 1 };

export const TemplateEditor: React.FC<TemplateEditorProps> = (props) => {
  const { className, style, theme, onReady, onError } = props;
  const callbacks = useRef<TemplateEditorLifecycleOptions>({ onReady, onError });
  const canvasRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Parameters<NonNullable<typeof onReady>>[0]["engine"] | null>(null);

  const [status, setStatus] = useState<EditorStatus>("loading");
  const [error, setError] = useState<Error | null>(null);
  const [snapshot, setSnapshot] = useState<EditorSnapshot>(initialSnapshot);

  const themeStyle = useMemo(() => themeToCssVariables(theme) as React.CSSProperties, [theme]);

  callbacks.current = { onReady, onError };

  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement) return;

    const generation = createTemplateEditorGeneration(canvasElement, callbacks, {
      loading() {
        engineRef.current = null;
        setError(null);
        setStatus("loading");
      },
      snapshot: setSnapshot,
      ready(engine, nextSnapshot) {
        engineRef.current = engine;
        setSnapshot(nextSnapshot);
        setStatus("ready");
      },
      error(nextError) {
        engineRef.current = null;
        setError(nextError);
        setStatus("error");
      },
    });
    return () => {
      engineRef.current = null;
      generation.cancel();
    };
  }, []);

  const run = (action: (engine: NonNullable<typeof engineRef.current>) => void) => {
    const engine = engineRef.current;
    if (engine) action(engine);
  };
  const disabled = status !== "ready";
  const classes = ["te-theme", "te-mount", className].filter(Boolean).join(" ");
  const zoomLabel = `${Math.round(snapshot.zoom * 100)}%`;

  return (
    <div className={classes} style={{ ...themeStyle, ...style }}>
      <div className="te-topbar" role="toolbar" aria-label="Template editor controls">
        <strong className="te-title">Template editor</strong>
        <div className="te-controls">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Zoom out"
            disabled={disabled}
            onClick={() => run((engine) => engine.editor.zoomOut())}
          >
            −
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Reset zoom"
            disabled={disabled}
            onClick={() => run((engine) => engine.editor.resetZoom())}
          >
            {zoomLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Zoom in"
            disabled={disabled}
            onClick={() => run((engine) => engine.editor.zoomIn())}
          >
            +
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => run((engine) => engine.editor.fitToScreen())}
          >
            Fit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !snapshot.canUndo}
            onClick={() => run((engine) => engine.editor.undo())}
          >
            Undo
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !snapshot.canRedo}
            onClick={() => run((engine) => engine.editor.redo())}
          >
            Redo
          </Button>
        </div>
      </div>
      <div className="te-workspace">
        <div ref={canvasRef} className="te-canvas-viewport" data-testid="canvas-viewport" />
        {status === "loading" && (
          <div className="te-surface" role="status">
            Loading template editor…
          </div>
        )}
        {status === "error" && (
          <div className="te-surface te-error" role="alert">
            {error?.message ?? "Template editor initialization failed."}
          </div>
        )}
      </div>
    </div>
  );
};
