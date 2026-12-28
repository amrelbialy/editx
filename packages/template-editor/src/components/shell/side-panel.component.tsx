import type React from "react";

interface SidePanelProps {
  children: React.ReactNode;
}

export const SidePanel: React.FC<SidePanelProps> = (props) => {
  const { children } = props;
  return (
    <aside className="order-1 max-h-[40%] shrink-0 overflow-auto border-border border-t bg-card @3xl/editor:order-none @3xl/editor:max-h-full @3xl/editor:w-64 @3xl/editor:border-t-0 @3xl/editor:border-r">
      {children}
    </aside>
  );
};
