import type {
  FontFaceReference,
  ResolvedFontFace,
  TypefaceDefinition,
  TypefaceFaceDefinition,
} from "./typeface-types";
import { TypefaceError } from "./typeface-types";

export async function loadBrowserFontFace(
  serial: number,
  reference: FontFaceReference,
  definition: TypefaceDefinition,
  faceDefinition: TypefaceFaceDefinition,
  result: ResolvedFontFace,
): Promise<{ family: string; face: FontFace }> {
  if (typeof FontFace === "undefined" || typeof document === "undefined" || !document.fonts) {
    throw new TypefaceError("FONT_API_UNAVAILABLE", reference, "browser FontFace API unavailable");
  }
  if (!result || typeof result !== "object" || (!("url" in result) && !("bytes" in result))) {
    throw new TypefaceError("INVALID_RESULT", reference, "resolver returned no font source");
  }
  const family = `__editx_${serial}_${hash(referenceKey(reference))}`;
  const source =
    "url" in result
      ? `url(${JSON.stringify(result.url)})`
      : result.bytes instanceof Uint8Array
        ? result.bytes.slice().buffer
        : result.bytes;
  try {
    const pending = new FontFace(family, source, {
      weight: faceDefinition.weight,
      style: faceDefinition.style,
    });
    const face = await pending.load();
    return { family, face };
  } catch (cause) {
    throw new TypefaceError("LOAD_FAILED", reference, `failed to load ${definition.family}`, cause);
  }
}

export function referenceKey(reference: FontFaceReference): string {
  return `${reference.sourceId}\0${reference.typefaceId}\0${reference.faceId}`;
}

function hash(value: string): string {
  let result = 2166136261;
  for (let index = 0; index < value.length; index++)
    result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  return (result >>> 0).toString(36);
}
