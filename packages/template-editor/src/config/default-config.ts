import { Files, Layers, type LucideIcon } from "lucide-react";
import { en } from "../i18n/en";

export interface DockEntry {
  readonly id: "pages" | "layers" | "document" | "inspector";
  readonly label: string;
  readonly icon: LucideIcon;
}

export const dockEntries: readonly DockEntry[] = [
  { id: "pages", label: en.pages, icon: Files },
  { id: "layers", label: en.layers, icon: Layers },
];
