import type { EditxEngine } from "@editx/engine";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
} from "@editx/ui";
import {
  Eye,
  EyeOff,
  Group,
  Image,
  Lock,
  LockOpen,
  MoreHorizontal,
  Shapes,
  Type,
} from "lucide-react";
import type React from "react";
import { Fragment } from "react";
import { createLayerActions } from "../../../hooks/create-layer-actions";
import type { LayerRow as LayerRowData } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";
import { isPropertyDrivenByVariable } from "../../../utils/variable-binding-state";
import { getLayerActionItems } from "../../layer-action-items";

interface LayerRowProps {
  layer: LayerRowData;
  engine: EditxEngine;
  run: (action: () => void) => void;
}

const typeIcons = { text: Type, image: Image, group: Group, graphic: Shapes } as const;

export const LayerRow: React.FC<LayerRowProps> = (props) => {
  const { layer, engine, run } = props;
  const { id, type, label, depth, selected, selectable, visible, locked, canUnlock } = layer;
  const TypeIcon = typeIcons[type];
  const actions = createLayerActions(engine, [layer], run);
  const groups = getLayerActionItems(actions);

  return (
    <li
      className="flex items-center gap-1.5"
      style={{ paddingInlineStart: `${Math.min(depth, 4) * 0.5}rem` }}
    >
      <Button
        size="sm"
        variant={selected ? "default" : "ghost"}
        className="min-w-0 flex-1 justify-start"
        aria-pressed={selected}
        disabled={!selectable}
        onClick={() => run(() => engine.block.select(id))}
      >
        <TypeIcon className="h-4 w-4 shrink-0" />
        <span className="truncate">{label}</span>
      </Button>
      <IconButton
        label={visible ? en.hideLayer(label) : en.showLayer(label)}
        icon={visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        className="h-7 w-7"
        disabled={isPropertyDrivenByVariable(engine, id, "visible")}
        onClick={() => run(() => engine.block.setVisible(id, !visible))}
      />
      <IconButton
        label={
          canUnlock ? en.unlockLayer(label) : locked ? en.lockedLayer(label) : en.lockLayer(label)
        }
        icon={locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
        className="h-7 w-7"
        disabled={!actions.canToggleLock}
        onClick={actions.toggleLock}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton
            label={en.layerOptions(label)}
            icon={<MoreHorizontal className="h-4 w-4" />}
            className="h-7 w-7"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {Object.entries(groups).map(
            ([group, items]) =>
              items.length > 0 && (
                <Fragment key={group}>
                  {group !== "reorder" && <DropdownMenuSeparator />}
                  {items.map(({ id, label, icon: Icon, action, disabled, destructive }) => (
                    <DropdownMenuItem
                      key={id}
                      disabled={disabled}
                      onSelect={action}
                      className={
                        destructive ? "text-destructive focus:text-destructive" : undefined
                      }
                    >
                      <Icon aria-hidden="true" />
                      {label}
                    </DropdownMenuItem>
                  ))}
                </Fragment>
              ),
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};
