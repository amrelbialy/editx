import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { en } from "../../i18n/en";
import {
  PageSettingsPanel,
  type PageSettingsView,
} from "./page-settings/page-settings-panel.component";

interface DocumentPanelProps {
  engine: EditxEngine;
  pageId: number;
  run: (action: () => void) => void;
  /** Each new request id reopens the panel in the requested view. */
  request?: { view: PageSettingsView; id: number };
}

export const DocumentPanel: React.FC<DocumentPanelProps> = (props) => {
  const { engine, pageId, run, request } = props;

  return (
    <section aria-label={en.document} className="p-3">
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
