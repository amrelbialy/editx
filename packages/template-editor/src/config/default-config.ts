import {
  Braces,
  Files,
  Image,
  Layers,
  LayoutTemplate,
  type LucideIcon,
  Shapes,
  Type,
  Upload,
  UserRound,
} from "lucide-react";
import { en } from "../i18n/en";

export interface DockEntry {
  readonly id:
    | "pages"
    | "templates"
    | "layers"
    | "document"
    | "inspector"
    | "text"
    | "shapes"
    | "images"
    | "uploads"
    | "variables"
    | "personalize";
  readonly label: string;
  readonly icon: LucideIcon;
}

export const dockEntries: readonly DockEntry[] = [
  { id: "templates", label: en.templates, icon: LayoutTemplate },
  { id: "pages", label: en.pages, icon: Files },
  { id: "text", label: en.text, icon: Type },
  { id: "shapes", label: en.shapes, icon: Shapes },
  { id: "images", label: en.images, icon: Image },
  { id: "uploads", label: en.uploads, icon: Upload },
  { id: "variables", label: en.variables, icon: Braces },
  { id: "layers", label: en.layers, icon: Layers },
];

export const personalizationDockEntries: readonly DockEntry[] = [
  { id: "personalize", label: en.personalize, icon: UserRound },
];
