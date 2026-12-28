import { themeToCssVariables } from "@editx/ui";
import type React from "react";
import { useMemo } from "react";
import { LayersPanel } from "./components/layers-panel/layers-panel.component";
import { PageNavigation } from "./components/page-navigation/page-navigation.component";
import { EditorTopBar } from "./components/shell/editor-top-bar.component";
import { useDocumentNavigation } from "./hooks/use-document-navigation";
import { useEngine } from "./hooks/use-engine";
import type { TemplateEditorProps } from "./template-editor.types";

export const TemplateEditor: React.FC<TemplateEditorProps> = (props) => {
  const { className, style, theme, onReady, onError } = props;
  const { canvasRef, engine, error, run, snapshot, status } = useEngine({ onReady, onError });
  const navigation = useDocumentNavigation(engine);

  const themeStyle = useMemo(() => themeToCssVariables(theme) as React.CSSProperties, [theme]);

  const classes = ["te-theme", "te-mount", "@container/editor", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} style={{ ...themeStyle, ...style }}>
      <EditorTopBar
        {...snapshot}
        disabled={status !== "ready"}
        onZoomOut={() => run((engine) => engine.editor.zoomOut())}
        onResetZoom={() => run((engine) => engine.editor.resetZoom())}
        onZoomIn={() => run((engine) => engine.editor.zoomIn())}
        onFit={() => run((engine) => engine.editor.fitToScreen())}
        onUndo={() => run((engine) => engine.editor.undo())}
        onRedo={() => run((engine) => engine.editor.redo())}
      />
      <div className="te-workspace flex-col @3xl/editor:flex-row">
        <div ref={canvasRef} className="te-canvas-viewport" data-testid="canvas-viewport" />
        {engine && navigation.snapshot && (
          <div className="max-h-24 @3xl/editor:max-h-full @3xl/editor:w-52 shrink-0 overflow-auto">
            <LayersPanel
              layers={navigation.snapshot.layers}
              onSelect={(id) => navigation.run(() => engine.block.select(id))}
            />
          </div>
        )}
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
      {navigation.error && (
        <p role="alert" className="px-3 py-1 text-destructive text-sm">
          {navigation.error}
        </p>
      )}
      {engine && navigation.snapshot && (
        <PageNavigation
          pages={navigation.snapshot.pages}
          activePageId={navigation.snapshot.activePageId}
          onNavigate={(id) => navigation.run(() => engine.scene.setActivePage(id))}
          onAdd={() => navigation.run(() => engine.scene.addPage())}
          onDuplicate={(id) => navigation.run(() => engine.scene.duplicatePage(id))}
          onMove={(id, index) => navigation.run(() => engine.scene.movePage(id, index))}
          onDelete={(id) => navigation.run(() => engine.scene.removePage(id))}
        />
      )}
    </div>
  );
};
