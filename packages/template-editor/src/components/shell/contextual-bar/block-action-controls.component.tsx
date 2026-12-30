import { Button, IconButton, Separator } from "@editx/ui";
import { MoreHorizontal } from "lucide-react";
import type React from "react";
import type { createLayerActions } from "../../../hooks/create-layer-actions";
import { en } from "../../../i18n/en";
import { getLayerActionItems } from "../../layer-action-items";
import { PropertyPopover } from "./property-popover.component";

interface BlockActionControlsProps {
  actions: ReturnType<typeof createLayerActions>;
}

export const BlockActionControls: React.FC<BlockActionControlsProps> = (props) => {
  const { actions } = props;
  const { reorder, edit, more } = getLayerActionItems(actions);
  const renderAction = ({
    id,
    label,
    icon: Icon,
    action,
    disabled,
    destructive,
    pressed,
  }: (typeof edit)[number]) => (
    <IconButton
      key={id}
      label={label}
      icon={<Icon className="size-4" />}
      className={
        destructive
          ? "size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          : "size-8 text-muted-foreground"
      }
      aria-pressed={pressed}
      disabled={disabled}
      onClick={action}
    />
  );
  return (
    <section
      aria-label={en.actions}
      className="te-scrollbar-none flex h-9 items-center gap-0.5 overflow-x-auto rounded-2xl border border-border bg-card/95 px-1.5 shadow-lg backdrop-blur-sm [&>*]:shrink-0"
    >
      {reorder.map(renderAction)}
      <Separator orientation="vertical" className="mx-0.5 h-5" />
      {edit.map(renderAction)}
      {more.length > 0 && (
        <PropertyPopover label={en.more} icon={<MoreHorizontal className="size-4" />}>
          {more.map(({ id, label, action, disabled }) => (
            <Button key={id} size="sm" variant="outline" disabled={disabled} onClick={action}>
              {label}
            </Button>
          ))}
        </PropertyPopover>
      )}
    </section>
  );
};
