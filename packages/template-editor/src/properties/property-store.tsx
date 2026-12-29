import type React from "react";
import { createContext, useContext, useMemo } from "react";

export type PropertySidePanel =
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
  | "text-advanced"
  | null;

interface PropertyState {
  propertySidePanel: PropertySidePanel;
  setPropertySidePanel: (panel: PropertySidePanel) => void;
  /** The template editor has no inline text editor, so styles always target the whole block. */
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
  children: React.ReactNode;
}> = (props) => {
  const { panel, onPanelChange, imageSrc, children } = props;
  const value = useMemo<PropertyState>(
    () => ({
      propertySidePanel: panel,
      setPropertySidePanel: onPanelChange,
      editingTextBlockId: null,
      textSelectionRange: null,
      originalImage: imageSrc ? { src: imageSrc } : null,
    }),
    [panel, onPanelChange, imageSrc],
  );
  return <PropertyStoreContext.Provider value={value}>{children}</PropertyStoreContext.Provider>;
};

export function usePropertyStore<T>(selector: (state: PropertyState) => T): T {
  return selector(useContext(PropertyStoreContext));
}
