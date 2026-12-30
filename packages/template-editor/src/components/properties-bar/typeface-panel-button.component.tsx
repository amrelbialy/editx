import { Button, cn } from "@editx/ui";
import { Type } from "lucide-react";
import type React from "react";
import { en } from "../../i18n/en";
import { usePropertyStore } from "../../properties/property-store";

export const TypefacePanelButton: React.FC<{ family: string; className?: string }> = (props) => {
  const { family, className } = props;
  const open = usePropertyStore((state) => state.propertySidePanel === "typefaces");
  const setPanel = usePropertyStore((state) => state.setPropertySidePanel);

  return (
    <Button
      variant={open ? "default" : "outline"}
      aria-label={`${en.openTypefaces}: ${family}`}
      aria-expanded={open}
      className={cn("h-8 max-w-44 justify-start px-2", className)}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => setPanel(open ? null : "typefaces")}
    >
      <Type className="h-4 w-4 shrink-0" />
      <span className="truncate">{family}</span>
    </Button>
  );
};
