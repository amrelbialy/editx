import type { EditxEngine } from "@editx/engine";
import type React from "react";
import { useState } from "react";
import { PageSettingsSection } from "./page-settings-section.component";
import type { PageUnit } from "./page-units";
import { ResizePagePanel } from "./resize-page-panel.component";

export type PageSettingsView = "settings" | "resize";

interface PageSettingsPanelProps {
  engine: EditxEngine;
  pageId: number;
  run: (action: () => void) => void;
  initialView?: PageSettingsView;
}

/** Page overview that drills into the Resize Page sub-panel. */
export const PageSettingsPanel: React.FC<PageSettingsPanelProps> = (props) => {
  const { engine, pageId, run, initialView = "settings" } = props;
  const page = engine.scene.getPageProperties(pageId);

  const [view, setView] = useState<PageSettingsView>(initialView);
  const [unit, setUnit] = useState<PageUnit>("px");

  if (view === "resize") {
    return (
      <ResizePagePanel
        key={`${pageId}-${unit}-${page.width}-${page.height}`}
        engine={engine}
        pageId={pageId}
        unit={unit}
        run={run}
        onUnitChange={setUnit}
        onBack={() => setView("settings")}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <PageSettingsSection
        engine={engine}
        pageId={pageId}
        unit={unit}
        run={run}
        onUnitChange={setUnit}
        onResize={() => setView("resize")}
      />
    </div>
  );
};
