import type { EditxEngine } from "@editx/engine";
import { Button, Input, SegmentedControl } from "@editx/ui";
import { Columns2, Rows2, Scaling } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { en } from "../../../i18n/en";
import { AppearanceBindingRows } from "../inspector/appearance-binding-rows.component";
import { InspectorRow } from "../inspector/inspector-row.component";
import { InspectorSection } from "../inspector/inspector-section.component";
import { PropertyVariableControl } from "../inspector/property-variable-control.component";
import { PageBackgroundControl } from "./page-background-control.component";
import { type PageUnit, toUnit } from "./page-units";
import { UnitSelect } from "./unit-select.component";

interface PageSettingsSectionProps {
  engine: EditxEngine;
  pageId: number;
  unit: PageUnit;
  run: (action: () => void) => void;
  onUnitChange: (unit: PageUnit) => void;
  onResize: () => void;
}

/** Read-only page size summary with entry points into resizing and page fill. */
export const PageSettingsSection: React.FC<PageSettingsSectionProps> = (props) => {
  const { engine, pageId, unit, run, onUnitChange, onResize } = props;
  const page = engine.scene.getPageProperties(pageId);
  const { resizable, styleEditable } = engine.block.getEffectiveCapabilities(pageId);

  const [, refreshLayout] = useState(0);

  return (
    <InspectorSection label={en.pageSettings}>
      <InspectorRow label={en.width}>
        <Input
          type="number"
          readOnly
          aria-label={en.width}
          suffix={unit}
          value={String(toUnit(page.width, unit))}
        />
      </InspectorRow>
      <InspectorRow label={en.height}>
        <Input
          type="number"
          readOnly
          aria-label={en.height}
          suffix={unit}
          value={String(toUnit(page.height, unit))}
        />
      </InspectorRow>
      <UnitSelect unit={unit} onUnitChange={onUnitChange} />
      <Button variant="outline" className="h-8 w-full" disabled={!resizable} onClick={onResize}>
        <Scaling className="h-4 w-4" />
        {en.resizePage}
      </Button>
      <InspectorRow label={en.layout}>
        <SegmentedControl
          ariaLabel={en.pageLayout}
          className="w-24"
          value={engine.editor.getPageViewMode()}
          options={[
            {
              value: "vertical-pages",
              label: <Rows2 aria-hidden="true" className="h-4 w-4" />,
              ariaLabel: en.vertical,
              tooltip: en.vertical,
            },
            {
              value: "horizontal-pages",
              label: <Columns2 aria-hidden="true" className="h-4 w-4" />,
              ariaLabel: en.horizontal,
              tooltip: en.horizontal,
            },
          ]}
          onValueChange={(mode) => {
            if (mode !== "vertical-pages" && mode !== "horizontal-pages") return;
            run(() => {
              engine.editor.setPageViewMode(mode);
              engine.editor.fitToScreen();
              refreshLayout((current) => current + 1);
            });
          }}
        />
      </InspectorRow>
      <InspectorRow label={en.fill}>
        <PropertyVariableControl
          engine={engine}
          blockId={pageId}
          property="fillColor"
          disabled={!styleEditable}
          run={run}
        >
          <PageBackgroundControl key={pageId} engine={engine} pageId={pageId} run={run} />
        </PropertyVariableControl>
      </InspectorRow>
      <AppearanceBindingRows
        engine={engine}
        blockId={pageId}
        styleEditable={styleEditable}
        run={run}
      />
    </InspectorSection>
  );
};
