import { en } from "../i18n/en";

export interface DockEntry {
  readonly id: "document" | "layers" | "inspector";
  readonly label: string;
  readonly pinned?: boolean;
}

export const dockEntries: readonly DockEntry[] = [
  { id: "document", label: en.document },
  { id: "layers", label: en.layers, pinned: true },
];
