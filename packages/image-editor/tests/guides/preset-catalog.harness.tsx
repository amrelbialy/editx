import { ImageEditor } from "../../src/image-editor";
import type { EditorHandle } from "../../src/image-editor.types";

declare global {
  interface Window {
    __presetCatalogEditor?: EditorHandle;
  }
}

export function PresetCatalogHarness({ manifestUrl }: { manifestUrl: string }) {
  return (
    <ImageEditor
      src="/fixtures/test-image-100x100.png"
      width="900px"
      height="600px"
      config={{ presetCatalog: { source: { type: "remote", version: "1.0.0", manifestUrl } } }}
      onReady={(handle) => {
        window.__presetCatalogEditor = handle;
      }}
    />
  );
}
