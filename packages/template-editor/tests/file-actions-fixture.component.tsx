import type { EditxEngine } from "@editx/engine";
import "../src/styles.css";
import { TemplateEditor } from "../src/template-editor";
import type { TemplateEditorSavePayload } from "../src/template-editor.types";

declare global {
  interface Window {
    __templateFileEngine?: EditxEngine;
    __templateFileSave?: TemplateEditorSavePayload;
  }
}

export function FileActionsFixture() {
  return (
    <div style={{ width: 900, height: 640 }}>
      <TemplateEditor
        onReady={({ engine }) => {
          window.__templateFileEngine = engine;
        }}
        onSave={(payload) => {
          window.__templateFileSave = payload;
        }}
      />
    </div>
  );
}
