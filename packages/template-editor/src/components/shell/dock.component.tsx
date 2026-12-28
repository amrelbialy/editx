import { Button } from "@editx/ui";
import type React from "react";
import type { DockEntry } from "../../config/default-config";
import { en } from "../../i18n/en";

interface DockProps {
  entries: readonly DockEntry[];
  active: DockEntry["id"] | null;
  disabled: boolean;
  onToggle: (id: DockEntry["id"]) => void;
}

export const Dock: React.FC<DockProps> = (props) => {
  const { entries, active, disabled, onToggle } = props;

  return (
    <nav
      aria-label={en.dock}
      className="order-last flex shrink-0 gap-2 overflow-auto border-border border-t bg-card p-3 @3xl/editor:order-first @3xl/editor:flex-col @3xl/editor:border-t-0 @3xl/editor:border-r"
    >
      {entries.map(({ id, label, pinned }) => (
        <Button
          key={id}
          size="sm"
          variant={active === id ? "default" : "ghost"}
          className={pinned ? "ms-auto @3xl/editor:ms-0 @3xl/editor:mt-auto" : undefined}
          aria-pressed={active === id}
          disabled={disabled}
          onClick={() => onToggle(id)}
        >
          {label}
        </Button>
      ))}
    </nav>
  );
};
