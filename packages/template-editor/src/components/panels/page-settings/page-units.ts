export type PageUnit = "px" | "in" | "cm" | "mm";

export const pageUnits: Record<PageUnit, number> = {
  px: 1,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
};

/** Converts a pixel value to the display unit, rounded for the unit's precision. */
export function toUnit(pixels: number, unit: PageUnit): number {
  return Number((pixels / pageUnits[unit]).toFixed(unit === "px" ? 0 : 2));
}

export function toPixels(value: number, unit: PageUnit): number {
  return value * pageUnits[unit];
}
