import { IconButton } from "@editx/ui";
import { Info } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";

export const InspectorHelp: React.FC<{ topic: string; hint: string }> = (props) => {
  const { topic, hint } = props;

  return (
    <IconButton
      label={en.helpFor(topic)}
      icon={<Info aria-hidden="true" className="h-3.5 w-3.5" />}
      className="h-6 w-6 shrink-0 text-muted-foreground"
      tooltip={hint}
      tooltipClassName="max-w-56 whitespace-normal"
    />
  );
};
