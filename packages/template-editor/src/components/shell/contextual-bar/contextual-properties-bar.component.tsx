import type { EditxEngine } from "@editx/engine";
import {
  Button,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@editx/ui";
import { SlidersHorizontal } from "lucide-react";
import type React from "react";
import { useContextualActions } from "../../../hooks/use-contextual-actions";
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import { BlockActionControls } from "./block-action-controls.component";
import { BlockLayoutControls } from "./block-layout-controls.component";
import { BlockStyleControls } from "./block-style-controls.component";
import { PagePropertiesControls } from "./page-properties-controls.component";

interface ContextualPropertiesBarProps {
  engine: EditxEngine;
  layers: readonly LayerRow[];
  run: (action: () => void) => void;
  onOpenInspector: () => void;
}

export const ContextualPropertiesBar: React.FC<ContextualPropertiesBarProps> = (props) => {
  const { engine, layers, run, onOpenInspector } = props;
  const actions = useContextualActions(engine, layers, run);
  const blockId = actions.primary?.id;
  const blockType = blockId ? engine.block.getType(blockId) : undefined;
  const capabilities = blockId ? engine.block.getEffectiveCapabilities(blockId) : null;
  const pageId = engine.scene.getCurrentPage();
  const restricted = Boolean(
    capabilities &&
      (!capabilities.styleEditable ||
        !capabilities.movable ||
        !capabilities.resizable ||
        !capabilities.rotatable ||
        !capabilities.deletable ||
        !capabilities.duplicatable),
  );

  return (
    <section
      aria-label={en.contextualProperties}
      className="te-scrollbar-none absolute inset-x-2 top-2 z-10 mx-auto flex h-10 w-fit max-w-[calc(100%-1rem)] flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-border bg-card/95 px-3 shadow-lg backdrop-blur-sm [&>*]:shrink-0"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {blockId && capabilities ? (
        <>
          <BlockStyleControls
            engine={engine}
            blockId={blockId}
            blockType={blockType}
            styleEditable={capabilities.styleEditable}
            contentReplaceable={capabilities.contentReplaceable}
            run={run}
          />
          <BlockLayoutControls
            engine={engine}
            blockId={blockId}
            movable={capabilities.movable}
            resizable={capabilities.resizable}
            rotatable={capabilities.rotatable}
            run={run}
          />
          <BlockActionControls actions={actions} onOpenInspector={onOpenInspector} />
          {restricted && (
            <span className="text-muted-foreground text-xs" role="note">
              {en.restrictedControls}
            </span>
          )}
        </>
      ) : pageId !== null ? (
        <>
          <PagePropertiesControls engine={engine} pageId={pageId} run={run} />
          <Separator orientation="vertical" className="mx-0.5 h-5" />
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 gap-1.5 px-2.5 text-muted-foreground text-xs"
                  onClick={onOpenInspector}
                  aria-label={en.openInspector}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span className="hidden @6xl/editor:inline">{en.advanced}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{en.advanced}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </>
      ) : null}
    </section>
  );
};
