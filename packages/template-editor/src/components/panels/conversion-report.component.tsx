import { Button, IconButton } from "@editx/ui";
import { TriangleAlert, X } from "lucide-react";
import type React from "react";
import type { FileFormatReport } from "../../file-formats.types";
import { en } from "../../i18n/en";

interface ConversionReportProps {
  report: FileFormatReport;
  onView?: () => void;
  onDismissWarning?: (warning?: string) => void;
}

export const ConversionReport: React.FC<ConversionReportProps> = (props) => {
  const { report, onView, onDismissWarning } = props;
  const { filename, operation, warnings } = report;
  const action = operation === "import" ? en.conversionImported : en.conversionExported;

  if (onView) {
    return (
      <div className="flex items-center justify-between gap-2 border-t border-border bg-card px-3 py-1">
        <p role="status" className="min-w-0 truncate text-sm">
          {action} {filename}.
          {warnings.length > 0 ? ` ${en.conversionWarnings}: ${warnings.length}.` : ""}
        </p>
        {warnings.length > 0 && (
          <Button size="sm" variant="outline" className="shrink-0" onClick={onView}>
            {en.viewConversionWarnings}
          </Button>
        )}
      </div>
    );
  }

  if (!warnings.length) return null;
  return (
    <section className="flex flex-col gap-2 rounded-md border border-border bg-muted p-3">
      <h3 className="flex items-center gap-1.5 font-medium text-sm">
        <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        {en.conversionWarnings} ({warnings.length})
      </h3>
      <p className="break-words text-muted-foreground text-xs">
        {action} {filename}. {en.conversionWarningHint}
      </p>
      <ul className="flex list-disc flex-col gap-1.5 break-words ps-4 text-xs">
        {warnings.map((warning) => (
          <li key={warning}>
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0">{warning}</span>
              {onDismissWarning && (
                <IconButton
                  className="h-6 w-6 shrink-0"
                  label={`${en.dismissConversionWarning}: ${warning}`}
                  tooltip={en.dismissConversionWarning}
                  icon={<X className="h-3.5 w-3.5" />}
                  onClick={() => onDismissWarning(warning)}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      {onDismissWarning && (
        <Button size="sm" variant="outline" className="self-end" onClick={() => onDismissWarning()}>
          {en.dismissAllConversionWarnings}
        </Button>
      )}
    </section>
  );
};
