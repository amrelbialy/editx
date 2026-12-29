import type { EditxEngine } from "@editx/engine";
import { Button, Input, Section } from "@editx/ui";
import { Scaling } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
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
  const resizable = engine.block.getEffectiveCapabilities(pageId).resizable;

  return (
    <>
      <Section label={en.pageSettings}>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            readOnly
            label={en.sizeW}
            aria-label={en.width}
            suffix={unit}
            value={String(toUnit(page.width, unit))}
          />
          <Input
            type="number"
            readOnly
            label={en.sizeH}
            aria-label={en.height}
            suffix={unit}
            value={String(toUnit(page.height, unit))}
          />
        </div>
        <UnitSelect unit={unit} onUnitChange={onUnitChange} />
        <Button variant="outline" className="h-8 w-full" disabled={!resizable} onClick={onResize}>
          <Scaling className="h-4 w-4" />
          {en.resizePage}
        </Button>
      </Section>
      <Section label={en.fill} separator>
        <div className="flex items-center justify-between gap-2 text-sm">
          {en.pageBackground}
          <PageBackgroundControl key={pageId} engine={engine} pageId={pageId} run={run} />
        </div>
      </Section>
    </>
  );
};
