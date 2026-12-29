import type { EditxEngine, ImageAssetSource } from "@editx/engine";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TemplateEditorProps } from "../../template-editor.types";
import { createTemplateEditorGeneration, type EditorSnapshot } from "./init-editor";

type EditorStatus = "loading" | "ready" | "error";

const initialSnapshot: EditorSnapshot = { canRedo: false, canUndo: false, zoom: 1 };

export function useEngine(options: TemplateEditorProps) {
  const callbacks = useRef(options);
  const canvasRef = useRef<HTMLElement>(null);
  const engineRef = useRef<EditxEngine | null>(null);
  const startedBlank = useRef(!options.initialDocument);

  const [status, setStatus] = useState<EditorStatus>("loading");
  const [engine, setEngine] = useState<EditxEngine | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [assetSources, setAssetSources] = useState<readonly ImageAssetSource[]>([]);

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

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!engine || !canvas || !startedBlank.current) return;

    // Fit after the ready controls and the renderer's resize have laid out the canvas.
    const observer = new ResizeObserver(() => {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      observer.disconnect();
      engine.editor.fitToScreen();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [engine]);

  useEffect(() => {
    if (!engine) {
      setAssetSources([]);
      return;
    }
    const update = () => setAssetSources(engine.asset.getSources("image"));
    update();
    return engine.asset.onSourcesChanged(update);
  }, [engine]);

  const run = (action: (engine: EditxEngine) => void) => {
    const engine = engineRef.current;
    if (engine) action(engine);
  };

  return {
    assetSources,
    canvasRef,
    engine,
    error,
    run,
    snapshot,
    status,
  };
}
