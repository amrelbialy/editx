import type React from "react";
import { createContext, useContext, useMemo } from "react";

export type PropertySidePanel =
  | "typefaces"
  | "shape"
  | "color"
  | "fill"
  | "background"
  | "shadow"
  | "position"
  | "stroke"
  | "adjust"
  | "filter"
  | "imageFill"
  | "crop"
  | "text-advanced"
  | null;

interface PropertyState {
  propertySidePanel: PropertySidePanel;
  setPropertySidePanel: (panel: PropertySidePanel) => void;
  editingTextBlockId: number | null;
  textSelectionRange: { from: number; to: number } | null;
  /** Source of the selected image, used for filter thumbnails. */
  originalImage: { src: string } | null;
}

const fallbackState: PropertyState = {
  propertySidePanel: null,
  setPropertySidePanel: () => {},
  editingTextBlockId: null,
  textSelectionRange: null,
  originalImage: null,
};

const PropertyStoreContext = createContext<PropertyState>(fallbackState);

export const PropertyStoreProvider: React.FC<{
  panel: PropertySidePanel;
  onPanelChange: (panel: PropertySidePanel) => void;
  imageSrc: string | null;
  textEditing?: { blockId: number | null; range: PropertyState["textSelectionRange"] };
  children: React.ReactNode;
}> = (props) => {
  const { panel, onPanelChange, imageSrc, textEditing, children } = props;
  const editingTextBlockId = textEditing?.blockId ?? null;
  const textSelectionRange = textEditing?.range ?? null;
  const value = useMemo<PropertyState>(
    () => ({
      propertySidePanel: panel,
      setPropertySidePanel: onPanelChange,
      editingTextBlockId,
      textSelectionRange,
      originalImage: imageSrc ? { src: imageSrc } : null,
    }),
    [panel, onPanelChange, imageSrc, editingTextBlockId, textSelectionRange],
  );
  return <PropertyStoreContext.Provider value={value}>{children}</PropertyStoreContext.Provider>;
};

export function usePropertyStore<T>(selector: (state: PropertyState) => T): T {
  return selector(useContext(PropertyStoreContext));
}
