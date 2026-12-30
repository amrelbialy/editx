import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@editx/ui";
import { useState } from "react";
import { en } from "../../i18n/en";
import type { TemplatePageExportTarget } from "../../utils/export-pages";

interface ExportImagesDialogProps {
  open: boolean;
  busy: boolean;
  pages: readonly { id: number; name: string }[];
  activePageId: number | null;
  onOpenChange: (open: boolean) => void;
  onExport: (target: TemplatePageExportTarget, format: "png" | "jpeg" | "webp") => Promise<void>;
}

export function ExportImagesDialog(props: ExportImagesDialogProps) {
  const { open, busy, pages, activePageId, onOpenChange, onExport } = props;
  const [mode, setMode] = useState<"current" | "selected" | "all">("current");
  const [format, setFormat] = useState<"png" | "jpeg" | "webp">("png");
  const [selected, setSelected] = useState<Set<number>>(() => new Set());

  const togglePage = (id: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const exportSelection = async () => {
    const target: TemplatePageExportTarget =
      mode === "current"
        ? { mode: "current" }
        : mode === "all"
          ? { mode: "all" }
          : { mode: "selected", ids: [...selected] };
    try {
      await onExport(target, format);
      onOpenChange(false);
    } catch {
      // The action hook publishes the error and keeps this dialog open for retry.
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-96">
        <DialogHeader>
          <DialogTitle>{en.exportImages}</DialogTitle>
          <DialogDescription>{en.exportImagesDescription}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {(["current", "selected", "all"] as const).map((next) => (
            <Button
              key={next}
              size="sm"
              variant={mode === next ? "default" : "outline"}
              aria-pressed={mode === next}
              disabled={busy || (next === "current" && activePageId === null)}
              onClick={() => setMode(next)}
            >
              {next === "current"
                ? en.currentPage
                : next === "selected"
                  ? en.selectedPages
                  : en.allPages}
            </Button>
          ))}
        </div>
        {mode === "selected" && (
          <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
            {pages.map((page) => (
              <Button
                key={page.id}
                size="sm"
                variant={selected.has(page.id) ? "secondary" : "ghost"}
                aria-pressed={selected.has(page.id)}
                onClick={() => togglePage(page.id)}
                disabled={busy}
              >
                {page.name}
              </Button>
            ))}
          </div>
        )}
        <Select
          value={format}
          onValueChange={(value) => setFormat(value === "jpeg" || value === "webp" ? value : "png")}
          disabled={busy}
        >
          <SelectTrigger aria-label={en.imageFormat} className="h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="png">PNG</SelectItem>
            <SelectItem value="jpeg">JPEG</SelectItem>
            <SelectItem value="webp">WebP</SelectItem>
          </SelectContent>
        </Select>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {en.cancel}
          </Button>
          <Button
            onClick={() => void exportSelection()}
            disabled={busy || (mode === "selected" && selected.size === 0)}
          >
            {busy ? en.exporting : en.export}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
