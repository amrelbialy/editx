import { Move } from "lucide-react";
import type React from "react";
import { en } from "../../../i18n/en";
import {
  TransformFields,
  type TransformFieldsProps,
} from "../../panels/inspector/transform-fields.component";
import { PropertyPopover } from "./property-popover.component";

export const BlockLayoutControls: React.FC<TransformFieldsProps> = (props) => (
  <PropertyPopover
    label={en.transform}
    shortLabel={en.position}
    icon={<Move className="h-4 w-4" />}
  >
    <div className="w-44">
      <TransformFields {...props} />
    </div>
  </PropertyPopover>
);
