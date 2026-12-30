import {
  ChevronDown,
  ChevronUp,
  Copy,
  Group,
  Lock,
  LockOpen,
  type LucideIcon,
  Trash2,
  Ungroup,
} from "lucide-react";
import type { createLayerActions } from "../hooks/create-layer-actions";
import { en } from "../i18n/en";

interface LayerActionItem {
  id: string;
  label: string;
  icon: LucideIcon;
  action: () => void;
  disabled?: boolean;
  destructive?: boolean;
  pressed?: boolean;
}

export function getLayerActionItems(actions: ReturnType<typeof createLayerActions>) {
  const reorder: LayerActionItem[] = [
    {
      id: "bring-forward",
      label: en.bringForward,
      icon: ChevronUp,
      disabled: !actions.can("movable"),
      action: actions.bringForward,
    },
    {
      id: "send-backward",
      label: en.sendBackward,
      icon: ChevronDown,
      disabled: !actions.can("movable"),
      action: actions.sendBackward,
    },
  ];
  const edit: LayerActionItem[] = [
    {
      id: "duplicate",
      label: en.duplicate,
      icon: Copy,
      disabled: !actions.can("duplicatable"),
      action: actions.duplicate,
    },
    {
      id: "delete",
      label: en.delete,
      icon: Trash2,
      disabled: !actions.can("deletable"),
      destructive: true,
      action: actions.delete,
    },
    {
      id: "lock",
      label: actions.locallyLocked ? en.unlock : en.lock,
      icon: actions.locallyLocked ? LockOpen : Lock,
      disabled: !actions.canToggleLock,
      pressed: actions.locked,
      action: actions.toggleLock,
    },
  ];
  const more: LayerActionItem[] = [];
  if (actions.targets.length > 1) {
    more.push({
      id: "group",
      label: en.group,
      icon: Group,
      disabled: !actions.canGroup,
      action: actions.group,
    });
  }
  if (actions.canUngroup) {
    more.push({ id: "ungroup", label: en.ungroup, icon: Ungroup, action: actions.ungroup });
  }
  return { reorder, edit, more };
}
