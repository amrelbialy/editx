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
import type { LayerRow } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import type { TemplateEditorMode } from "../../../template-editor.types";
import type { TextVariableRange } from "../../../utils/insert-text-variable";
import { BlockPropertiesBar } from "../../properties-bar/block-properties-bar.component";
import { GroupControls } from "../../properties-bar/group-controls.component";
import { PagePropertiesControls } from "./page-properties-controls.component";
import { TextVariableMenu } from "./text-variable-menu.component";

type BarBlockType = "text" | "graphic" | "image" | "group";

function isBarBlockType(type: string | undefined): type is BarBlockType {
  return type === "text" || type === "graphic" || type === "image" || type === "group";
}

interface ContextualPropertiesBarProps {
  engine: EditxEngine;
  layers: readonly LayerRow[];
  /** Page whose own block is selected; the page bar is shown only then. */
  selectedPageId: number | null;
  run: (action: () => void) => void;
  onOpenInspector: () => void;
  onResizePage: () => void;
  mode: TemplateEditorMode;
  textEditing: { blockId: number | null; range: TextVariableRange | null };
}

export const ContextualPropertiesBar: React.FC<ContextualPropertiesBarProps> = (props) => {
  const { engine, layers, selectedPageId, run, onOpenInspector, onResizePage, mode, textEditing } =
    props;
  const selection = layers.filter(({ selected }) => selected);
  const blockId = selection[0]?.id;
  const blockType = blockId ? engine.block.getType(blockId) : undefined;
  const capabilities = blockId ? engine.block.getEffectiveCapabilities(blockId) : null;
  const pageId = blockId === undefined && mode === "creator" ? selectedPageId : null;
  if (blockId === undefined && pageId === null) return null;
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
      {blockId && capabilities && isBarBlockType(blockType) ? (
        <>
          <fieldset
            disabled={!capabilities.styleEditable}
            aria-label={en.contextualProperties}
            className="contents"
          >
            {selection.length > 1 ? (
              <GroupControls engine={engine} blockId={blockId} />
            ) : (
              <BlockPropertiesBar engine={engine} blockId={blockId} blockType={blockType} />
            )}
          </fieldset>
          {restricted && (
            <span className="text-muted-foreground text-xs" role="note">
              {en.restrictedControls}
            </span>
          )}
        </>
      ) : pageId !== null ? (
        <PagePropertiesControls engine={engine} pageId={pageId} run={run} onResize={onResizePage} />
      ) : null}
      {mode === "creator" &&
        blockId !== undefined &&
        textEditing.blockId === blockId &&
        textEditing.range && (
          <TextVariableMenu engine={engine} blockId={blockId} range={textEditing.range} run={run} />
        )}
      {mode === "creator" && (blockId !== undefined || pageId !== null) && (
        <>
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
      )}
    </section>
  );
};
