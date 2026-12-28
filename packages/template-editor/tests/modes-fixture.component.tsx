import type { EditxEngine } from "@editx/engine";
import { useState } from "react";
import "../src/styles.css";
import { TemplateEditor } from "../src/template-editor";
import type { AssetSource, TemplateEditorMode } from "../src/template-editor.types";

declare global {
  interface Window {
    __templateModeEngine?: EditxEngine;
    __templateModeEngineIdentity?: EditxEngine;
  }
}

const pixel =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mNk+M/wHwAF/gL+X2NDWQAAAABJRU5ErkJggg==";
const assetSources: readonly AssetSource[] = [
  {
    id: "media",
    label: "Media",
    list: () => ({ items: [{ id: "catalog-photo", label: "Catalog photo", thumbnailUrl: pixel }] }),
    resolve: () => ({ url: pixel }),
  },
];

export function ModesFixture() {
  const [mode, setMode] = useState<TemplateEditorMode>("creator");
  return (
    <div style={{ width: 900, height: 640 }}>
      <TemplateEditor
        mode={mode}
        onModeChange={setMode}
        assetSources={assetSources}
        onReady={({ engine }) => {
          window.__templateModeEngine = engine;
          window.__templateModeEngineIdentity = engine;
        }}
      />
    </div>
  );
}
