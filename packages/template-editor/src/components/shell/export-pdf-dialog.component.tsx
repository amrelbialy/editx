import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@editx/ui";
import { useState } from "react";
import type { TemplatePdfPageScope } from "../../file-formats.types";
import { en } from "../../i18n/en";

interface ExportPdfDialogProps {
  busy: boolean;
  hasCurrentPage: boolean;
  error?: string;
  onOpenChange: (open: boolean) => void;
  onExport: (scope: TemplatePdfPageScope) => Promise<boolean | undefined>;
}

export function ExportPdfDialog(props: ExportPdfDialogProps) {
  const { busy, hasCurrentPage, error, onOpenChange, onExport } = props;
  const [submitted, setSubmitted] = useState(false);
  const [scope, setScope] = useState<TemplatePdfPageScope>(hasCurrentPage ? "current" : "all");
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="w-96">
        <DialogHeader>
          <DialogTitle>{en.exportPdf}</DialogTitle>
          <DialogDescription>{en.exportPdfDescription}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {(["current", "all"] as const).map((option) => (
            <Button
              key={option}
              size="sm"
              variant={scope === option ? "default" : "outline"}
              aria-pressed={scope === option}
              disabled={busy || (option === "current" && !hasCurrentPage)}
              onClick={() => setScope(option)}
            >
              {option === "current" ? en.currentPage : en.allPages}
            </Button>
          ))}
        </div>
        {submitted && error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            {en.cancel}
          </Button>
          <Button
            disabled={busy || (scope === "current" && !hasCurrentPage)}
            onClick={() => {
              setSubmitted(true);
              void onExport(scope).then((success) => {
                if (success) onOpenChange(false);
              });
            }}
          >
            {busy ? en.exporting : en.export}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
