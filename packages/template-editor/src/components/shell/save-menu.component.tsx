import type { PortableArchiveMissingResource } from "@editx/engine";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
} from "@editx/ui";
import { ChevronDown, Save } from "lucide-react";
import type React from "react";
import { useRef, useState } from "react";
import type { useConversionActions } from "../../hooks/use-conversion-actions";
import { en } from "../../i18n/en";
import type { TemplatePageExportTarget } from "../../utils/export-pages";
import { ExportImagesDialog } from "./export-images-dialog.component";
import { ExportPdfDialog } from "./export-pdf-dialog.component";

interface SaveMenuProps {
  disabled: boolean;
  busy: boolean;
  error?: string;
  pages: readonly { id: number; name: string }[];
  activePageId: number | null;
  archiveMissing: readonly PortableArchiveMissingResource[] | null;
  conversion?: ReturnType<typeof useConversionActions>;
  onSave: () => void;
  onExportDesign: () => void;
  onExportArchive: () => void;
  onExportImages: (
    target: TemplatePageExportTarget,
    format: "png" | "jpeg" | "webp",
  ) => Promise<void>;
  onImportFile: (file: File) => void;
  onConfirmPartialArchive: () => void;
  onCancelArchive: () => void;
}

export const SaveMenu: React.FC<SaveMenuProps> = (props) => {
  const {
    disabled,
    busy,
    error,
    pages,
    activePageId,
    archiveMissing,
    conversion,
    onSave,
    onExportDesign,
    onExportArchive,
    onExportImages,
    onImportFile,
    onConfirmPartialArchive,
    onCancelArchive,
  } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const conversionFileRef = useRef<HTMLInputElement>(null);
  const svgImageFileRef = useRef<HTMLInputElement>(null);

  const [imagesOpen, setImagesOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const importFile = (file?: File) => {
    if (file) onImportFile(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <>
      <div className="flex overflow-hidden rounded-lg shadow-sm">
        <Button
          size="sm"
          variant="default"
          className="h-8 gap-1.5 rounded-e-none px-3"
          disabled={disabled || busy}
          onClick={onSave}
        >
          <Save className="h-4 w-4" />
          {busy ? en.working : en.save}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="default"
              className="h-8 w-8 rounded-s-none border-s border-primary-foreground/20 p-0"
              aria-label={en.saveOptions}
              disabled={disabled || busy}
            >
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setImagesOpen(true)}>
              {en.exportImages}
            </DropdownMenuItem>
            {conversion?.exportPdf && (
              <DropdownMenuItem onSelect={() => setPdfOpen(true)}>{en.exportPdf}</DropdownMenuItem>
            )}
            {conversion && (
              <>
                <DropdownMenuItem onSelect={() => void conversion.exportFile("pptx")}>
                  {en.exportPptx}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void conversion.exportFile("svg")}>
                  {en.exportCurrentPageSvg}
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onExportArchive}>{en.exportArchive}</DropdownMenuItem>
            <DropdownMenuItem onSelect={onExportDesign}>{en.exportDesign}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => fileRef.current?.click()}>
              {en.importDesign}
            </DropdownMenuItem>
            {conversion && (
              <DropdownMenuItem onSelect={() => conversionFileRef.current?.click()}>
                {en.importPptxOrSvg}
              </DropdownMenuItem>
            )}
            {conversion?.importSvgAsImage && (
              <DropdownMenuItem onSelect={() => svgImageFileRef.current?.click()}>
                {en.importSvgAsImage}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Input
        ref={fileRef}
        className="hidden"
        type="file"
        accept=".editx,.json,.editx.json"
        aria-label={en.importDesign}
        onChange={(event) => importFile(event.currentTarget.files?.[0])}
      />
      {conversion && (
        <Input
          ref={conversionFileRef}
          className="hidden"
          type="file"
          accept=".pptx,.svg"
          aria-label={en.importPptxOrSvg}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void conversion.importFile(file);
          }}
        />
      )}
      {conversion?.importSvgAsImage && (
        <Input
          ref={svgImageFileRef}
          className="hidden"
          type="file"
          accept=".svg"
          aria-label={en.importSvgAsImage}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void conversion.importSvgAsImage?.(file);
          }}
        />
      )}
      <ExportImagesDialog
        open={imagesOpen}
        busy={busy}
        pages={pages}
        activePageId={activePageId}
        onOpenChange={setImagesOpen}
        onExport={onExportImages}
      />
      {pdfOpen && conversion?.exportPdf && (
        <ExportPdfDialog
          busy={busy}
          hasCurrentPage={activePageId !== null}
          error={error}
          onOpenChange={setPdfOpen}
          onExport={conversion.exportPdf}
        />
      )}
      <Dialog
        open={archiveMissing !== null}
        onOpenChange={(open) => {
          if (!open) onCancelArchive();
        }}
      >
        <DialogContent className="w-96">
          <DialogHeader>
            <DialogTitle>{en.partialArchiveTitle}</DialogTitle>
            <DialogDescription>{en.partialArchiveDescription}</DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 list-disc overflow-y-auto ps-5 wrap-anywhere text-sm">
            {archiveMissing?.map((item) => (
              <li key={`${item.reason}-${JSON.stringify(item.resource)}`}>{item.message}</li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={onCancelArchive}>
              {en.cancel}
            </Button>
            <Button variant="destructive" onClick={onConfirmPartialArchive}>
              {en.exportPartialArchive}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
