import { useState } from "react";
import type { DockEntry } from "../config/default-config";

export function useEditorPanel() {
  const [panel, setPanel] = useState<DockEntry["id"] | null>(null);
  return {
    panel,
    setPanel,
    togglePanel: (id: DockEntry["id"]) => setPanel((current) => (current === id ? null : id)),
  };
}
