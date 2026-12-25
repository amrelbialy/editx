import { EditxArchiveError } from "./archive-error";
import {
  EDITX_ARCHIVE_PATHS,
  type EditxArchiveEmbeddedFontV2,
  type EditxArchiveEmbeddedImageV2,
  type EditxArchiveResourcesManifestV2,
  type PortableArchiveMissingResource,
} from "./archive-types";
import { jsonEqual } from "./archive-validation";

export function parsePortableResources(value: unknown): EditxArchiveResourcesManifestV2 {
  if (
    !record(value) ||
    value.kind !== "editx-resources-manifest" ||
    value.schemaVersion !== 1 ||
    !Array.isArray(value.images) ||
    !Array.isArray(value.fonts) ||
    !Array.isArray(value.missing)
  )
    invalid("Invalid resources manifest");
  const expected = {
    kind: "editx-resources-manifest",
    schemaVersion: 1,
    images: value.images.map(parseImage),
    fonts: value.fonts.map(parseFont),
    missing: value.missing.map(parseMissing),
  } as const;
  if (!jsonEqual(value, expected)) invalid("Resources manifest has unexpected fields");
  return expected;
}

function parseImage(value: unknown): EditxArchiveEmbeddedImageV2 {
  if (
    !record(value) ||
    value.type !== "image" ||
    !strings(value, ["sourceId", "assetId", "member", "digest", "mimeType"]) ||
    !exactKeys(value, [
      "type",
      "sourceId",
      "assetId",
      "member",
      "digest",
      "byteLength",
      "mimeType",
    ]) ||
    !length(value.byteLength) ||
    !/^[a-f0-9]{64}$/.test(value.digest as string) ||
    value.member !== `assets/${value.digest}.bin`
  )
    invalid("Invalid embedded image");
  return value as unknown as EditxArchiveEmbeddedImageV2;
}

function parseFont(value: unknown): EditxArchiveEmbeddedFontV2 {
  if (
    !record(value) ||
    value.type !== "font" ||
    value.embeddingPermission !== "allowed" ||
    !strings(value, [
      "sourceId",
      "typefaceId",
      "faceId",
      "member",
      "digest",
      "family",
      "weight",
      "style",
    ]) ||
    !exactKeys(value, [
      "type",
      "sourceId",
      "typefaceId",
      "faceId",
      "member",
      "digest",
      "byteLength",
      "embeddingPermission",
      "family",
      "weight",
      "style",
    ]) ||
    !length(value.byteLength) ||
    !/^[a-f0-9]{64}$/.test(value.digest as string) ||
    value.member !== `fonts/${value.digest}.bin`
  )
    invalid("Invalid embedded font");
  return value as unknown as EditxArchiveEmbeddedFontV2;
}

function parseMissing(value: unknown): PortableArchiveMissingResource {
  const reasons = new Set([
    "unresolved",
    "external-url",
    "legacy-font",
    "invalid-inline-data",
    "resolver-returned-url",
    "embedding-forbidden",
    "embedding-permission-unknown",
  ]);
  if (
    !record(value) ||
    !exactKeys(value, ["resource", "reason", "message"]) ||
    !record(value.resource) ||
    !reasons.has(value.reason as string) ||
    typeof value.message !== "string" ||
    !validMissingResource(value.resource, value.reason as string)
  )
    invalid("Invalid missing resource report");
  return value as unknown as PortableArchiveMissingResource;
}

function validMissingResource(resource: Record<string, unknown>, reason: string): boolean {
  if (resource.type === "image")
    return (
      ["unresolved", "resolver-returned-url"].includes(reason) &&
      exactKeys(resource, ["type", "sourceId", "assetId"]) &&
      strings(resource, ["sourceId", "assetId"])
    );
  if (resource.type === "font")
    return (
      [
        "unresolved",
        "resolver-returned-url",
        "embedding-forbidden",
        "embedding-permission-unknown",
      ].includes(reason) &&
      exactKeys(resource, ["type", "sourceId", "typefaceId", "faceId"]) &&
      strings(resource, ["sourceId", "typefaceId", "faceId"])
    );
  if (resource.type === "image-url")
    return (
      ["external-url", "invalid-inline-data"].includes(reason) &&
      exactKeys(resource, ["type", "url"]) &&
      strings(resource, ["url"])
    );
  return (
    resource.type === "legacy-font" &&
    reason === "legacy-font" &&
    exactKeys(resource, ["type", "family"]) &&
    strings(resource, ["family"])
  );
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function strings(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return keys.every((key) => typeof value[key] === "string" && value[key] !== "");
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}
function length(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function invalid(message: string): never {
  throw new EditxArchiveError("INVALID_MANIFEST", message, {
    entryPath: EDITX_ARCHIVE_PATHS.resourcesManifest,
  });
}
