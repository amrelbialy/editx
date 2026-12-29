import { cn, IconButton, PopoverContainerProvider } from "@editx/ui";
import { Plus } from "lucide-react";
import type React from "react";
import { useRef, useState } from "react";
import { dockEntries, personalizationDockEntries } from "../../config/default-config";
import { handleEditorShortcut } from "../../hooks/editor-shortcuts";
import { useDocumentNavigation } from "../../hooks/use-document-navigation";
import { useDocumentReplacement } from "../../hooks/use-document-replacement";
import { useEngine } from "../../hooks/use-engine";
import { useTemplateEditorMode } from "../../hooks/use-template-editor-mode";
import { useTemplateFileActions } from "../../hooks/use-template-file-actions";
import { en } from "../../i18n/en";
import { useEditorPanel } from "../../store/use-editor-panel";
import type { TemplateEditorProps } from "../../template-editor.types";
import { useEditorTheme } from "../../theme/use-editor-theme";
import { PageLabels } from "../page-navigation/page-labels.component";
import { AssetsPanel } from "../panels/assets-panel.component";
import { DocumentPanel } from "../panels/document-panel.component";
import { InspectorPanel } from "../panels/inspector/inspector-panel.component";
import { LayersPanel } from "../panels/layers-panel.component";
import { Pages } from "../panels/pages.component";
import { PersonalizationPanel } from "../panels/personalization-panel.component";
import { ShapesPanel } from "../panels/shapes-panel.component";
import { TemplatesPanel } from "../panels/templates-panel.component";
import { TextPanel } from "../panels/text-panel.component";
import { VariablesPanel } from "../panels/variables-panel.component";
import { CanvasArea } from "./canvas-area.component";
import { BlockActionOverlay } from "./contextual-bar/block-action-overlay.component";
import { ContextualPropertiesBar } from "./contextual-bar/contextual-properties-bar.component";
import { Dock } from "./dock.component";
import { SidePanel } from "./side-panel.component";
import { Topbar } from "./topbar.component";

export const EditorShell: React.FC<TemplateEditorProps> = (props) => {
  const {
    assetSources = [],
    className,
    style,
    theme,
    typefaceSources = [],
    onReady,
    onError,
  } = props;
  const activeDockTrigger = useRef<HTMLButtonElement>(null);

  const { canvasRef, engine, error, run, snapshot, status } = useEngine({
    assetSources,
    initialDocument: props.initialDocument,
    typefaceSources,
    onReady,
    onError,
  });
  const {
    snapshot: navigation,
    error: actionError,
    run: runDocument,
  } = useDocumentNavigation(engine);
  const { panel, setPanel, togglePanel } = useEditorPanel();
  const themeStyle = useEditorTheme(theme);
  const { mode, onModeChange: requestModeChange } = useTemplateEditorMode(props, engine, setPanel);
  const replacement = useDocumentReplacement(engine, props.confirmDocumentReplacement);
  const fileActions = useTemplateFileActions(engine, props, replacement);

  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);

  const disabled = status !== "ready";
  const activePanel = mode === "preview" ? null : panel;
  const visibleDockEntries =
    mode === "creator" ? dockEntries : mode === "personalization" ? personalizationDockEntries : [];
  const addPage =
    mode === "creator" && engine && navigation
      ? () =>
          runDocument(() => {
            engine.scene.addPage();
            engine.editor.fitToScreen();
          })
      : undefined;
  const panelTitles = {
    templates: en.templates,
    pages: en.pages,
    layers: en.layers,
    text: en.text,
    shapes: en.shapes,
    images: en.images,
    uploads: en.uploads,
    variables: en.variables,
    personalize: en.personalize,
    document: en.document,
    inspector: en.inspector,
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Delegate shortcuts only from focused editor descendants.
    <div
      ref={setPortalContainer}
      className={cn("te-theme te-mount @container/editor", className)}
      style={{ ...themeStyle, ...style }}
      onKeyDown={(event) => {
        if (engine) {
          handleEditorShortcut(event, engine, navigation?.layers, runDocument, mode);
        }
      }}
    >
      <PopoverContainerProvider value={portalContainer ?? undefined}>
        <Topbar
          {...snapshot}
          disabled={disabled}
          mode={mode}
          pages={navigation?.pages}
          activePageId={navigation?.activePageId}
          onPageChange={(id) =>
            runDocument(() => {
              engine?.scene.setActivePage(id);
              engine?.editor.fitToScreen();
            })
          }
          onModeChange={requestModeChange}
          documentOpen={activePanel === "document"}
          onDocument={() => togglePanel("document")}
          onZoomOut={() => run((engine) => engine.editor.zoomOut())}
          onZoomIn={() => run((engine) => engine.editor.zoomIn())}
          onZoomPreset={(zoom) => run((engine) => engine.editor.setZoom(zoom))}
          onAutoFit={() => run((engine) => engine.editor.fitToScreen())}
          onFit={() => run((engine) => engine.editor.fitToScreen(0))}
          onUndo={() => run((engine) => engine.editor.undo())}
          onRedo={() => run((engine) => engine.editor.redo())}
          fileActions={fileActions}
        />
        <div className="te-workspace flex-col @3xl/editor:flex-row">
          {mode !== "preview" && (
            <Dock
              entries={visibleDockEntries}
              active={activePanel}
              activeTriggerRef={activeDockTrigger}
              disabled={disabled}
              onToggle={togglePanel}
            />
          )}
          {engine && navigation && activePanel && (
            <SidePanel
              title={panelTitles[activePanel]}
              onClose={() => togglePanel(activePanel)}
              actions={
                mode === "creator" &&
                activePanel === "pages" &&
                addPage && (
                  <IconButton
                    label={en.addPage}
                    icon={<Plus className="size-4" />}
                    className="size-7"
                    onClick={addPage}
                  />
                )
              }
            >
              {mode === "creator" && activePanel === "pages" ? (
                <Pages
                  pages={navigation.pages}
                  activePageId={navigation.activePageId}
                  onNavigate={(id) =>
                    runDocument(() => {
                      engine.scene.setActivePage(id);
                      engine.editor.fitToScreen();
                    })
                  }
                  onDuplicate={(id) => runDocument(() => engine.scene.duplicatePage(id))}
                  onMove={(id, index) => runDocument(() => engine.scene.movePage(id, index))}
                  onDelete={(id) => runDocument(() => engine.scene.removePage(id))}
                />
              ) : mode === "creator" && activePanel === "templates" ? (
                <TemplatesPanel
                  provider={props.templateCatalog}
                  replacement={replacement}
                  onOpened={() => {
                    activeDockTrigger.current?.focus();
                    setPanel(null);
                  }}
                />
              ) : mode === "creator" && activePanel === "layers" ? (
                <LayersPanel layers={navigation.layers} engine={engine} run={runDocument} />
              ) : mode === "creator" && activePanel === "document" ? (
                navigation.activePageId !== null && (
                  <DocumentPanel
                    engine={engine}
                    pageId={navigation.activePageId}
                    run={runDocument}
                  />
                )
              ) : mode === "creator" && activePanel === "text" ? (
                <TextPanel engine={engine} run={runDocument} sources={typefaceSources} />
              ) : mode === "creator" && activePanel === "shapes" ? (
                <ShapesPanel engine={engine} run={runDocument} sources={assetSources} />
              ) : mode === "creator" && (activePanel === "images" || activePanel === "uploads") ? (
                <AssetsPanel
                  engine={engine}
                  mode={activePanel}
                  run={runDocument}
                  sources={assetSources}
                />
              ) : mode === "creator" && activePanel === "variables" ? (
                <VariablesPanel engine={engine} run={runDocument} />
              ) : mode === "personalization" ? (
                <PersonalizationPanel engine={engine} run={runDocument} sources={assetSources} />
              ) : (
                <InspectorPanel
                  engine={engine}
                  activePageId={navigation.activePageId}
                  layers={navigation.layers}
                  run={runDocument}
                />
              )}
            </SidePanel>
          )}
          <CanvasArea
            canvasRef={canvasRef}
            status={status}
            error={error}
            pageLabels={
              mode !== "preview" && engine && navigation?.pages.length ? (
                <PageLabels engine={engine} pages={navigation.pages} />
              ) : undefined
            }
            onAddPage={addPage}
            blockActions={
              mode === "creator" && engine && navigation ? (
                <BlockActionOverlay engine={engine} layers={navigation.layers} run={runDocument} />
              ) : undefined
            }
            contextualBar={
              mode !== "preview" && engine && navigation ? (
                <ContextualPropertiesBar
                  engine={engine}
                  layers={navigation.layers}
                  run={runDocument}
                  onOpenInspector={() => togglePanel("inspector")}
                  mode={mode}
                />
              ) : undefined
            }
          />
        </div>
        {(actionError || fileActions.error) && (
          <p role="alert" className="px-3 py-1 text-destructive text-sm">
            {actionError || fileActions.error?.message}
          </p>
        )}
      </PopoverContainerProvider>
    </div>
  );
};
