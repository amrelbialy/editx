import { cn, PopoverContainerProvider } from "@editx/ui";
import type React from "react";
import { useState } from "react";
import { dockEntries } from "../../config/default-config";
import { handleEditorShortcut } from "../../hooks/editor-shortcuts";
import { useDocumentNavigation } from "../../hooks/use-document-navigation";
import { useEngine } from "../../hooks/use-engine";
import { en } from "../../i18n/en";
import { useEditorPanel } from "../../store/use-editor-panel";
import type { TemplateEditorProps } from "../../template-editor.types";
import { useEditorTheme } from "../../theme/use-editor-theme";
import { InspectorPanel } from "../panels/inspector/inspector-panel.component";
import { LayersPanel } from "../panels/layers-panel.component";
import { Pages } from "../panels/pages.component";
import { CanvasArea } from "./canvas-area.component";
import { ContextualPropertiesBar } from "./contextual-bar/contextual-properties-bar.component";
import { Dock } from "./dock.component";
import { SidePanel } from "./side-panel.component";
import { Topbar } from "./topbar.component";

export const EditorShell: React.FC<TemplateEditorProps> = (props) => {
  const { className, style, theme, onReady, onError } = props;
  const { canvasRef, engine, error, run, snapshot, status } = useEngine({ onReady, onError });
  const {
    snapshot: navigation,
    error: actionError,
    run: runDocument,
  } = useDocumentNavigation(engine);
  const { panel, togglePanel } = useEditorPanel();
  const themeStyle = useEditorTheme(theme);

  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);

  const disabled = status !== "ready";
  const pageName = navigation?.pages.find(({ id }) => id === navigation.activePageId)?.name;
  const addPage =
    engine && navigation ? () => runDocument(() => engine.scene.addPage()) : undefined;
  const panelTitle =
    panel === "pages"
      ? en.pages
      : panel === "layers"
        ? en.layers
        : panel === "document"
          ? en.document
          : en.inspector;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Delegate shortcuts only from focused editor descendants.
    <div
      ref={setPortalContainer}
      className={cn("te-theme te-mount @container/editor", className)}
      style={{ ...themeStyle, ...style }}
      onKeyDown={(event) => {
        if (engine) {
          handleEditorShortcut(event, engine, navigation?.layers, runDocument);
        }
      }}
    >
      <PopoverContainerProvider value={portalContainer ?? undefined}>
        <Topbar
          {...snapshot}
          disabled={disabled}
          documentOpen={panel === "document"}
          onDocument={() => togglePanel("document")}
          onZoomOut={() => run((engine) => engine.editor.zoomOut())}
          onZoomIn={() => run((engine) => engine.editor.zoomIn())}
          onZoomPreset={(zoom) => run((engine) => engine.editor.setZoom(zoom))}
          onAutoFit={() => run((engine) => engine.editor.fitToScreen())}
          onFit={() => run((engine) => engine.editor.fitToScreen(0))}
          onUndo={() => run((engine) => engine.editor.undo())}
          onRedo={() => run((engine) => engine.editor.redo())}
        />
        <div className="te-workspace flex-col @3xl/editor:flex-row">
          <Dock entries={dockEntries} active={panel} disabled={disabled} onToggle={togglePanel} />
          {engine && navigation && addPage && panel && (
            <SidePanel title={panelTitle} onClose={() => togglePanel(panel)}>
              {panel === "pages" ? (
                <Pages
                  pages={navigation.pages}
                  activePageId={navigation.activePageId}
                  onNavigate={(id) => runDocument(() => engine.scene.setActivePage(id))}
                  onAdd={addPage}
                  onDuplicate={(id) => runDocument(() => engine.scene.duplicatePage(id))}
                  onMove={(id, index) => runDocument(() => engine.scene.movePage(id, index))}
                  onDelete={(id) => runDocument(() => engine.scene.removePage(id))}
                />
              ) : panel === "layers" ? (
                <LayersPanel layers={navigation.layers} engine={engine} run={runDocument} />
              ) : panel === "document" ? (
                <section aria-label={en.document} className="flex flex-col gap-2 p-3">
                  <p className="text-muted-foreground text-sm">{en.documentPending}</p>
                </section>
              ) : (
                <InspectorPanel engine={engine} layers={navigation.layers} run={runDocument} />
              )}
            </SidePanel>
          )}
          <CanvasArea
            canvasRef={canvasRef}
            status={status}
            error={error}
            pageName={pageName}
            onAddPage={addPage}
            contextualBar={
              engine && navigation ? (
                <ContextualPropertiesBar
                  engine={engine}
                  layers={navigation.layers}
                  run={runDocument}
                  onOpenInspector={() => togglePanel("inspector")}
                />
              ) : undefined
            }
          />
        </div>
        {actionError && (
          <p role="alert" className="px-3 py-1 text-destructive text-sm">
            {actionError}
          </p>
        )}
      </PopoverContainerProvider>
    </div>
  );
};
