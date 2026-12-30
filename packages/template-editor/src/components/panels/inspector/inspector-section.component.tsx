import { Separator } from "@editx/ui";
import type React from "react";
import { useId } from "react";
import { InspectorHelp } from "./inspector-help.component";

export const InspectorSection: React.FC<{
  label: string;
  separator?: boolean;
  hint?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}> = (props) => {
  const { label, separator, hint, action, children } = props;
  const headingId = useId();
  const heading = (
    <h3 id={headingId} className="font-semibold text-foreground text-sm">
      {label}
    </h3>
  );

  return (
    <>
      {separator && <Separator />}
      <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          {hint ? (
            <div className="flex min-w-0 items-center gap-1.5">
              {heading}
              <InspectorHelp topic={label} hint={hint} />
            </div>
          ) : (
            heading
          )}
          {action}
        </div>
        {children}
      </section>
    </>
  );
};
