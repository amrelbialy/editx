import type React from "react";

export const InspectorRow: React.FC<{ label: string; children: React.ReactNode }> = (props) => {
  const { label, children } = props;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
};
