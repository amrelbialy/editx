import type { FontFaceReference } from "@editx/engine";

export function fontFaceReferencesEqual(a?: FontFaceReference, b?: FontFaceReference): boolean {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.sourceId === b.sourceId &&
      a.typefaceId === b.typefaceId &&
      a.faceId === b.faceId)
  );
}

export function referenceKey(reference: FontFaceReference): string {
  return `${reference.sourceId}\0${reference.typefaceId}\0${reference.faceId}`;
}
