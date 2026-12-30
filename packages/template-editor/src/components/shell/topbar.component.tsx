import {
  Button,
  IconButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
} from "@editx/ui";
import { FileText, Redo2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import type React from "react";
import type { useTemplateFileActions } from "../../hooks/use-template-file-actions";
import { en } from "../../i18n/en";
import type { TemplateEditorMode } from "../../template-editor.types";
import { SaveMenu } from "./save-menu.component";
import { ZoomMenu } from "./zoom-menu.component";

interface TopbarProps extends React.ComponentProps<typeof ZoomMenu> {
  activePageId?: number | null;
  canRedo: boolean;
  canUndo: boolean;
  documentOpen: boolean;
  mode: TemplateEditorMode;
  pages?: readonly { id: number; name: string }[];
  onDocument: () => void;
  onModeChange?: (mode: TemplateEditorMode) => void;
  onPageChange?: (pageId: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  fileActions: ReturnType<typeof useTemplateFileActions>;
}

export const Topbar: React.FC<TopbarProps> = (props) => {
  const {
    activePageId,
    canRedo,
    canUndo,
    documentOpen,
    mode,
    pages = [],
    onDocument,
    onModeChange,
    onPageChange,
    onUndo,
    onRedo,
    fileActions,
    ...zoom
  } = props;
  const groupClass =
    "flex items-stretch overflow-hidden rounded-lg border border-border bg-card shadow-sm divide-x divide-border";
  return (
    <div className="te-topbar" role="toolbar" aria-label={en.controls}>
      <div className="flex items-center gap-1">
        {mode === "creator" && (
          <>
            <Button
              size="sm"
              variant={documentOpen ? "default" : "ghost"}
              className="h-8 gap-1.5 px-2.5 text-xs"
              aria-pressed={documentOpen}
              disabled={zoom.disabled}
              onClick={onDocument}
            >
              <FileText className="h-4 w-4" />
              {en.document}
            </Button>
            <Separator orientation="vertical" className="mx-1 h-6" />
            <div className={groupClass}>
              <IconButton
                className="h-8 w-8 rounded-none"
                disabled={zoom.disabled || !canUndo}
                onClick={onUndo}
                label={en.undo}
                icon={<Undo2 className="h-4 w-4" />}
              />
              <IconButton
                className="h-8 w-8 rounded-none"
                disabled={zoom.disabled || !canRedo}
                onClick={onRedo}
                label={en.redo}
                icon={<Redo2 className="h-4 w-4" />}
              />
            </div>
          </>
        )}
        {mode === "preview" && pages.length > 0 && activePageId != null && (
          <Select
            value={String(activePageId)}
            onValueChange={(value) => onPageChange?.(Number(value))}
            disabled={zoom.disabled}
          >
            <SelectTrigger aria-label={en.previewPage} className="h-8 w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pages.map((page) => (
                <SelectItem key={page.id} value={String(page.id)}>
                  {page.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="flex items-center rounded-md border border-border bg-card p-0.5">
          {(["creator", "personalization", "preview"] as const).map((nextMode) => (
            <Button
              key={nextMode}
              size="sm"
              variant={mode === nextMode ? "default" : "ghost"}
              className="h-7 px-2 text-xs"
              aria-pressed={mode === nextMode}
              disabled={zoom.disabled || !onModeChange}
              onClick={() => onModeChange?.(nextMode)}
            >
              {nextMode === "creator"
                ? en.creatorMode
                : nextMode === "personalization"
                  ? en.personalizationMode
                  : en.previewMode}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <div className={groupClass}>
          <IconButton
            className="h-8 w-8 rounded-none"
            disabled={zoom.disabled}
            onClick={zoom.onZoomOut}
            label={en.zoomOut}
            icon={<ZoomOut className="h-4 w-4" />}
          />
          <ZoomMenu {...zoom} />
          <IconButton
            className="h-8 w-8 rounded-none"
            disabled={zoom.disabled}
            onClick={zoom.onZoomIn}
            label={en.zoomIn}
            icon={<ZoomIn className="h-4 w-4" />}
          />
        </div>
        {mode === "creator" && (
          <>
            <Separator orientation="vertical" className="mx-1 h-6" />
            <SaveMenu
              disabled={zoom.disabled}
              busy={fileActions.busy}
              error={fileActions.error?.message}
              pages={pages}
              activePageId={activePageId ?? null}
              archiveMissing={fileActions.archiveReview?.missing ?? null}
              conversion={fileActions.conversion}
              onSave={() => void fileActions.save()}
              onExportDesign={fileActions.exportDesign}
              onExportArchive={() => void fileActions.exportArchive()}
              onExportImages={fileActions.exportImages}
              onImportFile={(file) => void fileActions.importFile(file)}
              onConfirmPartialArchive={fileActions.confirmPartialArchive}
              onCancelArchive={fileActions.cancelArchive}
            />
          </>
        )}
      </div>
    </div>
  );
};
