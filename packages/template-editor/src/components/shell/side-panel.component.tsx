import { IconButton } from "@editx/ui";
import { X } from "lucide-react";
import type React from "react";
import { en } from "../../i18n/en";

interface SidePanelProps {
  children: React.ReactNode;
  actions?: React.ReactNode;
  title: string;
  heading?: React.ReactNode;
  onClose: () => void;
}

export const SidePanel: React.FC<SidePanelProps> = (props) => {
  const { children, actions, title, heading, onClose } = props;
  return (
    <aside
      aria-label={title}
      className="order-1 flex max-h-[40%] shrink-0 flex-col border-border border-t bg-card @3xl/editor:order-none @3xl/editor:max-h-full @3xl/editor:w-72 @3xl/editor:border-t-0 @3xl/editor:border-r"
    >
      <header className="flex h-9 shrink-0 items-center justify-between gap-2 border-border border-b px-3 @5xl/editor:h-10">
        {heading ?? <h2 className="font-medium text-sm">{title}</h2>}
        <div className="flex shrink-0 items-center gap-1.5">
          {actions}
          <IconButton
            label={en.close}
            icon={<X className="h-4 w-4" />}
            className="h-7 w-7"
            onClick={onClose}
          />
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
};
