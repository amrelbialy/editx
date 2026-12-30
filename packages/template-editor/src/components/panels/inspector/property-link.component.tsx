import { Button } from "@editx/ui";
import { ChevronRight } from "lucide-react";
import type React from "react";
import type { PropertySidePanel } from "../../../properties/property-store";
import { usePropertyStore } from "../../../properties/property-store";

interface PropertyLinkProps {
  panel: NonNullable<PropertySidePanel>;
  label: string;
  disabled?: boolean;
}

export const PropertyLink: React.FC<PropertyLinkProps> = (props) => {
  const { panel, label, disabled } = props;
  const open = usePropertyStore((state) => state.setPropertySidePanel);

  return (
    <Button
      variant="outline"
      disabled={disabled}
      className="w-full justify-between px-2"
      onClick={() => open(panel)}
    >
      {label}
      <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
    </Button>
  );
};
