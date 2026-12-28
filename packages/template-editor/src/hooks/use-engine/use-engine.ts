import type { EditxEngine } from "@editx/engine";
import { useEffect, useRef, useState } from "react";
import type { TemplateEditorLifecycleOptions } from "../../template-editor.types";
import { createTemplateEditorGeneration, type EditorSnapshot } from "./init-editor";

type EditorStatus = "loading" | "ready" | "error";

const initialSnapshot: EditorSnapshot = { canRedo: false, canUndo: false, zoom: 1 };

export function useEngine(options: TemplateEditorLifecycleOptions) {
  const callbacks = useRef(options);
  const canvasRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<EditxEngine | null>(null);

  const [status, setStatus] = useState<EditorStatus>("loading");
  const [engine, setEngine] = useState<EditxEngine | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [snapshot, setSnapshot] = useState(initialSnapshot);

  callbacks.current = options;

  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement) return;

    const generation = createTemplateEditorGeneration(canvasElement, callbacks, {
      loading() {
        engineRef.current = null;
        setEngine(null);
        setError(null);
        setStatus("loading");
      },
      snapshot: setSnapshot,
      ready(engine, nextSnapshot) {
        engineRef.current = engine;
        setEngine(engine);
        setSnapshot(nextSnapshot);
        setStatus("ready");
      },
      error(nextError) {
        engineRef.current = null;
        setEngine(null);
        setError(nextError);
        setStatus("error");
      },
    });
    return () => {
      engineRef.current = null;
      generation.cancel();
    };
  }, []);

  const run = (action: (engine: EditxEngine) => void) => {
    const engine = engineRef.current;
    if (engine) action(engine);
  };

  return { canvasRef, engine, error, run, snapshot, status };
}
