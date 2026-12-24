import type React from "react";
import { cn } from "../cn.js";
import { Separator } from "../separator/separator.component.js";
import type { SectionProps } from "./section.types.js";

export const Section: React.FC<SectionProps> = (props) => {
  const { label, children, separator, className } = props;

  return (
    <>
      {separator && <Separator className="my-1" />}
      <div className={cn("flex flex-col gap-1.5", className)}>
        <span className="text-fluid font-medium text-muted-foreground">{label}</span>
        {children}
      </div>
    </>
  );
};
