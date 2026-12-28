import type { EditxEngine } from "@editx/engine";
import { StrictMode, useEffect, useState } from "react";
import "../src/styles.css";
import { TemplateEditor } from "../src/template-editor";

declare global {
  interface Window {
    __templateEditorEngine?: EditxEngine;
  }
}

export function StrictRendererFixture(props: { hidden?: boolean; width?: number }) {
  const { hidden = false, width = 640 } = props;
  const [ready, setReady] = useState(false);

  useEffect(
    () => () => {
      delete window.__templateEditorEngine;
    },
    [],
  );

  return (
    <StrictMode>
      <output data-status={ready ? "ready" : "loading"} />
      <div style={{ display: hidden ? "none" : "block", width, height: 480 }}>
        <TemplateEditor
          onReady={({ engine }) => {
            window.__templateEditorEngine = engine;
            setReady(true);
          }}
        />
      </div>
    </StrictMode>
  );
}
