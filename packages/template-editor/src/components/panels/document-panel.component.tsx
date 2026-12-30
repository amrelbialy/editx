import type { EditxEngine } from "@editx/engine";
import type React from "react";
import type { FileFormatReport } from "../../file-formats.types";
import { en } from "../../i18n/en";
import { ConversionReport } from "./conversion-report.component";
import {
  PageSettingsPanel,
  type PageSettingsView,
} from "./page-settings/page-settings-panel.component";

interface DocumentPanelProps {
  engine: EditxEngine;
  pageId: number;
  run: (action: () => void) => void;
  conversionReport?: FileFormatReport | null;
  onDismissConversionWarning?: (warning?: string) => void;
  /** Each new request id reopens the panel in the requested view. */
  request?: { view: PageSettingsView; id: number };
}

export const DocumentPanel: React.FC<DocumentPanelProps> = (props) => {
  const { engine, pageId, run, request, conversionReport, onDismissConversionWarning } = props;

  return (
    <section aria-label={en.document} className="flex flex-col gap-3 p-3">
      {conversionReport && (
        <ConversionReport report={conversionReport} onDismissWarning={onDismissConversionWarning} />
      )}
      <PageSettingsPanel
        key={`${pageId}-${request?.id ?? 0}`}
        engine={engine}
        pageId={pageId}
        run={run}
        initialView={request?.view}
      />
    </section>
  );
};
