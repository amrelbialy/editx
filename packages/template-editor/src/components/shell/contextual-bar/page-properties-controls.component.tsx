import type { EditxEngine } from "@editx/engine";
import { Button, Separator } from "@editx/ui";
import { Scaling } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
import { PageBackgroundControl } from "../../panels/page-settings/page-background-control.component";

interface PagePropertiesControlsProps {
  engine: EditxEngine;
  pageId: number;
  run: (action: () => void) => void;
  onResize: () => void;
}

export const PagePropertiesControls: React.FC<PagePropertiesControlsProps> = (props) => {
  const { engine, pageId, run, onResize } = props;

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="h-8 gap-1.5 px-2.5 text-muted-foreground text-xs"
        disabled={!engine.block.getEffectiveCapabilities(pageId).resizable}
        onClick={onResize}
      >
        <Scaling className="h-4 w-4" />
        {en.resize}
      </Button>
      <Separator orientation="vertical" className="mx-0.5 h-5" />
      <PageBackgroundControl key={pageId} engine={engine} pageId={pageId} run={run} compact />
    </>
  );
};
