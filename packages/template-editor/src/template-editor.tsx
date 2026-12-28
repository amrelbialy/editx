import type React from "react";
import { useEffect, useRef } from "react";
import { createTemplateEditorGeneration } from "./lifecycle";
import type { TemplateEditorLifecycleOptions, TemplateEditorProps } from "./template-editor.types";

export const TemplateEditor: React.FC<TemplateEditorProps> = (props) => {
  const { className, style, onReady, onError } = props;
  const callbacks = useRef<TemplateEditorLifecycleOptions>({ onReady, onError });
  callbacks.current = { onReady, onError };

  useEffect(() => {
    const generation = createTemplateEditorGeneration(callbacks);
    return () => generation.cancel();
  }, []);

  const classes = ["te-theme", "te-mount", className].filter(Boolean).join(" ");
  return <div className={classes} style={style} />;
};
