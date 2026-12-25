import type { FontFaceLease, TypefaceEntry } from "./typeface-types";

export function createTypefaceLease(
  entry: TypefaceEntry,
  family: string,
  fallback: boolean,
  releaseEntry: () => void,
): FontFaceLease {
  entry.leases++;
  let released = false;
  return Object.freeze({
    family,
    fallback,
    release: () => {
      if (released) return;
      released = true;
      entry.leases--;
      if (entry.invalidated && entry.leases === 0) releaseEntry();
    },
  });
}

export function baseTypefaceLease(family: string, fallback: boolean): FontFaceLease {
  return { family, fallback, release() {} };
}

export function typefaceErrorMessage(value: unknown): string {
  return value instanceof Error ? value.message : "resolver failed";
}
