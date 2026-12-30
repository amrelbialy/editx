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
import { usePanelNavigation } from "../../hooks/use-panel-navigation";
import { useTemplateFileActions } from "../../hooks/use-template-file-actions";
import { en } from "../../i18n/en";
import { PropertyStoreProvider } from "../../properties/property-store";
import { defaultTypefaceSources } from "../../sources/default-typeface-source";
import type { TemplateEditorProps } from "../../template-editor.types";
import { useEditorTheme } from "../../theme/use-editor-theme";
import { PageLabels } from "../page-navigation/page-labels.component";
import { ConversionReport } from "../panels/conversion-report.component";
import { InspectorPanel } from "../panels/inspector/inspector-panel.component";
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
    typefaceSources = defaultTypefaceSources,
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
  const themeStyle = useEditorTheme(theme);
  const replacement = useDocumentReplacement(engine, props.confirmDocumentReplacement);
  const fileActions = useTemplateFileActions(engine, props, replacement);
  const conversionReport = fileActions.conversion?.report;
  const selectedLayers = navigation?.layers.filter(({ selected }) => selected);
  const selectedId = selectedLayers?.length === 1 ? selectedLayers[0]?.id : undefined;
  const {
    mode,
    activePanel,
    propertyPanel,
    imageSrc,
    documentRequest,
    openProperty,
    openInspector,
    openDocument,
    toggleDockPanel,
    onModeChange,
  } = usePanelNavigation(props, engine, selectedId, runDocument);
  const presetCatalog = useHostedPresetCatalog(props.presetCatalog);
  const textEditing = useInlineTextEditing(engine, mode !== "preview", textOverlayHost);

  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);
  const disabled = status !== "ready";
  const visibleDockEntries =
    mode === "creator" ? dockEntries : mode === "personalization" ? personalizationDockEntries : [];
  const navigatePage = (id: number, blockId?: number) =>
    runDocument(() => {
      if (!engine) return;
      if (blockId === undefined || engine.scene.getCurrentPage() !== id) {
        engine.scene.setActivePage(id);
        engine.editor.fitToScreen();
      }
      if (blockId !== undefined) engine.block.select(blockId);
    });
  const addPage =
    mode === "creator" && engine && navigation
      ? () =>
          runDocument(() => {
            engine.scene.addPage();
            engine.editor.fitToScreen();
          })
      : undefined;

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
            onModeChange={onModeChange}
            documentOpen={activePanel === "document"}
            onDocument={() =>
              activePanel === "document" ? toggleDockPanel("document") : openDocument("settings")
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
            onPanelChange={openProperty}
            imageSrc={imageSrc}
            textEditing={textEditing}
          >
            <div className="te-workspace flex-col @3xl/editor:flex-row">
              {mode !== "preview" && (
                <Dock
                  entries={visibleDockEntries}
                  active={activePanel}
                  activeTriggerRef={activeDockTrigger}
                  disabled={disabled}
                  onToggle={toggleDockPanel}
                />
              )}
              {activePanel === "inspector"
                ? engine &&
                  navigation && (
                    <InspectorPanel
                      engine={engine}
                      navigation={navigation}
                      propertyPanel={propertyPanel}
                      typefaceSources={typefaceSources}
                      run={runDocument}
                      onBack={() => openProperty(null)}
                      onClose={() => toggleDockPanel("inspector")}
                    />
                  )
                : engine &&
                  navigation &&
                  activePanel && (
                    <SidePanel title={en[activePanel]} onClose={() => toggleDockPanel(activePanel)}>
                      <DockPanelContent
                        engine={engine}
                        navigation={navigation}
                        mode={mode}
                        panel={activePanel}
                        documentRequest={documentRequest}
                        conversionReport={conversionReport}
                        onDismissConversionWarning={fileActions.conversion?.dismissWarning}
                        assetSources={registeredAssetSources}
                        templateCatalog={props.templateCatalog}
                        presetCatalog={presetCatalog}
                        replacement={replacement}
                        run={runDocument}
                        onNavigatePage={navigatePage}
                        onAddPage={addPage}
                      />
                    </SidePanel>
                  )}
              <CanvasArea
                canvasRef={canvasRef}
                textOverlayHost={textOverlayHost}
                status={status}
                error={error}
                pageLabels={
                  mode !== "preview" &&
                  propertyPanel !== "crop" &&
                  engine &&
                  navigation?.pages.length ? (
                    <PageLabels engine={engine} pages={navigation.pages} />
                  ) : undefined
                }
                onAddPage={addPage}
                blockActions={
                  mode === "creator" && propertyPanel !== "crop" && engine && navigation ? (
                    <BlockActionOverlay
                      engine={engine}
                      layers={navigation.layers}
                      run={runDocument}
                    />
                  ) : undefined
                }
                contextualBar={
                  mode !== "preview" && propertyPanel !== "crop" && engine && navigation ? (
                    <ContextualPropertiesBar
                      engine={engine}
                      layers={navigation.layers}
                      selectedPageId={navigation.selectedPageId}
                      run={runDocument}
                      onOpenInspector={openInspector}
                      onResizePage={() => openDocument("resize")}
                      mode={mode}
                      textEditing={textEditing}
                    />
                  ) : undefined
                }
              />
            </div>
          </PropertyStoreProvider>
          {mode === "creator" && conversionReport && (
            <ConversionReport report={conversionReport} onView={() => openDocument("settings")} />
          )}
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
