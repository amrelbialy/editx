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
  DropdownMenuTrigger,
  Input,
} from "@editx/ui";
import { ChevronDown, Save } from "lucide-react";
import type React from "react";
import { useRef, useState } from "react";
import { en } from "../../i18n/en";
import type { TemplatePageExportTarget } from "../../utils/export-pages";
import { ExportImagesDialog } from "./export-images-dialog.component";

interface SaveMenuProps {
  disabled: boolean;
  canSave: boolean;
  busy: boolean;
  pages: readonly { id: number; name: string }[];
  activePageId: number | null;
  archiveMissing: readonly PortableArchiveMissingResource[] | null;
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
    canSave,
    busy,
    pages,
    activePageId,
    archiveMissing,
    onSave,
    onExportDesign,
    onExportArchive,
    onExportImages,
    onImportFile,
    onConfirmPartialArchive,
    onCancelArchive,
  } = props;
  const [imagesOpen, setImagesOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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
          disabled={disabled || busy || !canSave}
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
            <DropdownMenuItem onSelect={onExportDesign}>{en.exportDesign}</DropdownMenuItem>
            <DropdownMenuItem onSelect={onExportArchive}>{en.exportArchive}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => fileRef.current?.click()}>
              {en.importDesign}
            </DropdownMenuItem>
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
      <ExportImagesDialog
        open={imagesOpen}
        busy={busy}
        pages={pages}
        activePageId={activePageId}
        onOpenChange={setImagesOpen}
        onExport={onExportImages}
      />
      <Dialog
        open={archiveMissing !== null}
        onOpenChange={(open) => {
          if (!open) onCancelArchive();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{en.partialArchiveTitle}</DialogTitle>
            <DialogDescription>{en.partialArchiveDescription}</DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 list-disc overflow-y-auto ps-5 text-sm">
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
