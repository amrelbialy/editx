import type { EditxEngine } from "@editx/engine";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
import { performLayerAction } from "../../../hooks/layer-actions";
import { toggleLayerLock } from "../../../hooks/layer-lock";
import type { LayerRow as LayerRowData } from "../../../hooks/use-document-navigation";
import { en } from "../../../i18n/en";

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
        onClick={() => run(() => engine.block.setVisible(id, !visible))}
      />
      <IconButton
        label={
          canUnlock ? en.unlockLayer(label) : locked ? en.lockedLayer(label) : en.lockLayer(label)
        }
        icon={locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
        className="h-7 w-7"
        disabled={locked && !canUnlock}
        onClick={() => run(() => toggleLayerLock(engine, id))}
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
          <DropdownMenuItem
            disabled={!layer.duplicatable}
            onSelect={() => run(() => performLayerAction(engine, "duplicate", [id]))}
          >
            {en.duplicate}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!layer.deletable}
            onSelect={() => run(() => performLayerAction(engine, "delete", [id]))}
          >
            {en.delete}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
};
