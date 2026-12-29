import {
  Braces,
  Image,
  Layers,
  LayoutTemplate,
  type LucideIcon,
  Shapes,
  Type,
  UserRound,
} from "lucide-react";
import { en } from "../i18n/en";

export interface DockEntry {
  readonly id:
    | "templates"
    | "layers"
    | "document"
    | "inspector"
    | "text"
    | "shapes"
    | "images"
    | "variables"
    | "personalize";
  readonly label: string;
  readonly icon: LucideIcon;
}

export const dockEntries: readonly DockEntry[] = [
  { id: "templates", label: en.templates, icon: LayoutTemplate },
  { id: "text", label: en.text, icon: Type },
  { id: "shapes", label: en.shapes, icon: Shapes },
  { id: "images", label: en.images, icon: Image },
  { id: "variables", label: en.variables, icon: Braces },
  { id: "layers", label: en.layers, icon: Layers },
];

export const personalizationDockEntries: readonly DockEntry[] = [
  { id: "personalize", label: en.personalize, icon: UserRound },
];
