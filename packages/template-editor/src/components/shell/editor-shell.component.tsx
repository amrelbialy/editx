import { cn, PopoverContainerProvider, TooltipProvider } from "@editx/ui";
import type React from "react";
import { useRef, useState } from "react";
import { dockEntries, personalizationDockEntries } from "../../config/default-config";
import { handleEditorShortcut } from "../../hooks/editor-shortcuts";
import { useDocumentNavigation } from "../../hooks/use-document-navigation";
import { useDocumentReplacement } from "../../hooks/use-document-replacement";
import { useEngine } from "../../hooks/use-engine";
import { useHostedPresetCatalog } from "../../hooks/use-hosted-preset-catalog";
import { useInlineTextEditing } from "../../hooks/use-inline-text-editing";
import { usePropertyPanel } from "../../hooks/use-property-panel";
import { useTemplateEditorMode } from "../../hooks/use-template-editor-mode";
import { useTemplateFileActions } from "../../hooks/use-template-file-actions";
import { en } from "../../i18n/en";
import { PropertyStoreProvider } from "../../properties/property-store";
import { useEditorPanel } from "../../store/use-editor-panel";
import type { TemplateEditorProps } from "../../template-editor.types";
import { useEditorTheme } from "../../theme/use-editor-theme";
import { PageLabels } from "../page-navigation/page-labels.component";
import { InspectorPanel } from "../panels/inspector/inspector-panel.component";
import type { PageSettingsView } from "../panels/page-settings/page-settings-panel.component";
import { PropertySidePanelView } from "../property-panels/property-side-panel.component";
import { CanvasArea } from "./canvas-area.component";
import { BlockActionOverlay } from "./contextual-bar/block-action-overlay.component";
import { ContextualPropertiesBar } from "./contextual-bar/contextual-properties-bar.component";
import { Dock } from "./dock.component";
import { DockPanelContent } from "./dock-panel-content.component";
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
  const textOverlayHost = useRef<HTMLDivElement>(null);

  const {
    assetSources: registeredAssetSources,
    canvasRef,
    engine,
    error,
    run,
    snapshot,
    status,
  } = useEngine({
    assetSources,
    initialDocument: props.initialDocument,
    plugins: props.plugins,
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
  const selectedLayer = navigation?.layers.find(({ selected }) => selected);
  const property = usePropertyPanel(engine, selectedLayer?.id);
  const presetCatalog = useHostedPresetCatalog(props.presetCatalog);
  const textEditing = useInlineTextEditing(engine, mode !== "preview", textOverlayHost);

  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);
  const [documentRequest, setDocumentRequest] = useState<{
    view: PageSettingsView;
    id: number;
  }>({ view: "settings", id: 0 });

  const disabled = status !== "ready";
  const activePanel = mode === "preview" ? null : panel;
  const propertyPanel = mode === "preview" ? null : property.panel;
  const visibleDockEntries =
    mode === "creator" ? dockEntries : mode === "personalization" ? personalizationDockEntries : [];
  const navigatePage = (id: number) =>
    runDocument(() => {
      engine?.scene.setActivePage(id);
      engine?.editor.fitToScreen();
    });
  const addPage =
    mode === "creator" && engine && navigation
      ? () =>
          runDocument(() => {
            engine.scene.addPage();
            engine.editor.fitToScreen();
          })
      : undefined;
  const toggleDockPanel = (id: Parameters<typeof togglePanel>[0]) => {
    if (propertyPanel) {
      property.setPanel(null);
      setPanel(id);
    } else {
      togglePanel(id);
    }
  };
  const openDocument = (view: PageSettingsView) => {
    setDocumentRequest((current) => ({ view, id: current.id + 1 }));
    property.setPanel(null);
    setPanel("document");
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
        <TooltipProvider>
          <Topbar
            {...snapshot}
            disabled={disabled}
            mode={mode}
            pages={navigation?.pages}
            activePageId={navigation?.activePageId}
            onPageChange={navigatePage}
            onModeChange={requestModeChange}
            documentOpen={activePanel === "document"}
            onDocument={() =>
              activePanel === "document" ? setPanel(null) : openDocument("settings")
            }
            canFitSelection={Boolean(navigation?.layers.some(({ selected }) => selected))}
            onZoomOut={() => run((engine) => engine.editor.zoomOut())}
            onZoomIn={() => run((engine) => engine.editor.zoomIn())}
            onZoomPreset={(zoom) => run((engine) => engine.editor.setZoom(zoom))}
            onAutoFit={() => run((engine) => engine.editor.fitToScreen())}
            onFit={() => run((engine) => engine.editor.fitToScreen(0))}
            onFitSelection={() => run((engine) => engine.editor.fitToSelection(24, true))}
            onUndo={() => run((engine) => engine.editor.undo())}
            onRedo={() => run((engine) => engine.editor.redo())}
            fileActions={fileActions}
          />
          <PropertyStoreProvider
            panel={propertyPanel}
            onPanelChange={property.setPanel}
            imageSrc={property.imageSrc}
            textEditing={textEditing}
          >
            <div className="te-workspace flex-col @3xl/editor:flex-row">
              {mode !== "preview" && (
                <Dock
                  entries={visibleDockEntries}
                  active={propertyPanel ? null : activePanel}
                  activeTriggerRef={activeDockTrigger}
                  disabled={disabled}
                  onToggle={toggleDockPanel}
                />
              )}
              {engine && selectedLayer && propertyPanel ? (
                <PropertySidePanelView
                  key={`${selectedLayer.id}-${propertyPanel}`}
                  engine={engine}
                  blockId={selectedLayer.id}
                  panel={propertyPanel}
                  styleEditable={selectedLayer.styleEditable}
                  contentReplaceable={selectedLayer.contentReplaceable}
                  onClose={() => property.setPanel(null)}
                />
              ) : activePanel === "inspector" ? (
                engine &&
                navigation && (
                  <InspectorPanel
                    engine={engine}
                    navigation={navigation}
                    run={runDocument}
                    onClose={() => togglePanel("inspector")}
                  />
                )
              ) : (
                engine &&
                navigation &&
                activePanel && (
                  <SidePanel title={en[activePanel]} onClose={() => togglePanel(activePanel)}>
                    <DockPanelContent
                      engine={engine}
                      navigation={navigation}
                      mode={mode}
                      panel={activePanel}
                      documentRequest={documentRequest}
                      assetSources={registeredAssetSources}
                      typefaceSources={typefaceSources}
                      templateCatalog={props.templateCatalog}
                      presetCatalog={presetCatalog}
                      replacement={replacement}
                      run={runDocument}
                      onNavigatePage={navigatePage}
                      onAddPage={addPage}
                    />
                  </SidePanel>
                )
              )}
              <CanvasArea
                canvasRef={canvasRef}
                textOverlayHost={textOverlayHost}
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
                    <BlockActionOverlay
                      engine={engine}
                      layers={navigation.layers}
                      run={runDocument}
                    />
                  ) : undefined
                }
                contextualBar={
                  mode !== "preview" && engine && navigation ? (
                    <ContextualPropertiesBar
                      engine={engine}
                      layers={navigation.layers}
                      selectedPageId={navigation.selectedPageId}
                      run={runDocument}
                      onOpenInspector={() => toggleDockPanel("inspector")}
                      onResizePage={() => openDocument("resize")}
                      mode={mode}
                    />
                  ) : undefined
                }
              />
            </div>
          </PropertyStoreProvider>
          {(actionError || fileActions.error) && (
            <p role="alert" className="px-3 py-1 text-destructive text-sm">
              {actionError || fileActions.error?.message}
            </p>
          )}
        </TooltipProvider>
      </PopoverContainerProvider>
    </div>
  );
};
