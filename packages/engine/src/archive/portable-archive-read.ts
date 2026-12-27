import { EDITX_TEMPLATE_KIND, type EditxNativeDocument } from "../document-types";
import { collectImageDependencies } from "../image-asset-dependencies";
import { collectTypefaceDependencies } from "../typeface-dependencies";
import { EditxArchiveError } from "./archive-error";
import {
  EDITX_ARCHIVE_KIND,
  EDITX_ARCHIVE_PATHS,
  EDITX_PORTABLE_ARCHIVE_SCHEMA_VERSION,
  type EditxArchiveManifestV2,
  type EditxArchiveResourcesManifestV2,
  type PortableArchiveMissingResource,
  type ReadEditxArchiveResultV2,
} from "./archive-types";
import {
  jsonEqual,
  parseJsonMember,
  validateNativeDocument,
  validatePng,
} from "./archive-validation";
import { validIntrinsicImageData } from "./portable-archive";
import { parsePortableResources } from "./portable-manifest-validation";
import { validatePortableImageStructure } from "./portable-resource-validation";
import { sha256 } from "./sha256";
import { addTemplateImageDependencies } from "./template-variable-dependencies";

export function readPortableArchive(
  entries: ReadonlyMap<string, Uint8Array>,
  payload: Record<string, unknown>,
): ReadEditxArchiveResultV2 {
  const preview = record(payload.members) && "preview" in payload.members;
  const expectedManifest: EditxArchiveManifestV2 = {
    kind: EDITX_ARCHIVE_KIND,
    schemaVersion: EDITX_PORTABLE_ARCHIVE_SCHEMA_VERSION,
    selfContained: payload.selfContained === true,
    members: {
      document: EDITX_ARCHIVE_PATHS.document,
      resourcesManifest: EDITX_ARCHIVE_PATHS.resourcesManifest,
      ...(preview ? { preview: EDITX_ARCHIVE_PATHS.preview } : {}),
    },
  };
  if (!jsonEqual(payload, expectedManifest)) invalid("Invalid archive v2 manifest");
  const { json, document } = validateNativeDocument(
    required(entries, EDITX_ARCHIVE_PATHS.document),
  );
  const resources = parsePortableResources(
    parseJsonMember(
      required(entries, EDITX_ARCHIVE_PATHS.resourcesManifest),
      EDITX_ARCHIVE_PATHS.resourcesManifest,
    ),
  );
  const expectedMembers = new Set<string>([
    EDITX_ARCHIVE_PATHS.manifest,
    EDITX_ARCHIVE_PATHS.document,
    EDITX_ARCHIVE_PATHS.resourcesManifest,
    ...(preview ? [EDITX_ARCHIVE_PATHS.preview] : []),
  ]);
  const embedded = new Map<string, Uint8Array>();
  for (const resource of [...resources.images, ...resources.fonts]) {
    expectedMembers.add(resource.member);
    const bytes = required(entries, resource.member);
    if (bytes.length !== resource.byteLength || sha256(bytes) !== resource.digest) {
      throw new EditxArchiveError("INTEGRITY_CHECK_FAILED", "Resource digest does not match", {
        entryPath: resource.member,
      });
    }
    if ("mimeType" in resource) {
      try {
        validatePortableImageStructure(bytes, resource.mimeType);
      } catch (cause) {
        throw new EditxArchiveError("INVALID_ARCHIVE", "Embedded image is not usable", {
          entryPath: resource.member,
          cause,
        });
      }
    }
    embedded.set(resource.member, bytes.slice());
  }
  for (const path of entries.keys()) {
    if (!expectedMembers.has(path)) {
      throw new EditxArchiveError("UNKNOWN_MEMBER", `Unexpected archive member: ${path}`, {
        entryPath: path,
      });
    }
  }
  validateInventory(document, resources);
  if (expectedManifest.selfContained !== (resources.missing.length === 0)) {
    invalid("selfContained does not match the resource report");
  }
  const previewBytes = entries.get(EDITX_ARCHIVE_PATHS.preview);
  if (previewBytes) validatePng(previewBytes);
  return {
    manifest: freeze(expectedManifest),
    resources: freeze(resources),
    documentJson: json,
    embedded,
    ...(previewBytes ? { preview: previewBytes.slice() } : {}),
  };
}

function validateInventory(
  document: EditxNativeDocument,
  resources: EditxArchiveResourcesManifestV2,
): void {
  const accounted = new Set<string>();
  for (const image of resources.images) accounted.add(`image\0${image.sourceId}\0${image.assetId}`);
  for (const font of resources.fonts)
    accounted.add(`font\0${font.sourceId}\0${font.typefaceId}\0${font.faceId}`);
  for (const item of resources.missing) accounted.add(resourceKey(item.resource));
  const requiredKeys = new Set<string>();
  for (const dependency of addTemplateImageDependencies(
    document,
    collectImageDependencies(document.scene.blocks),
  )) {
    if (dependency.type === "asset")
      requiredKeys.add(`image\0${dependency.reference.sourceId}\0${dependency.reference.assetId}`);
    else if (!validIntrinsicImageData(dependency.url))
      requiredKeys.add(`image-url\0${dependency.url}`);
  }
  if (document.kind === EDITX_TEMPLATE_KIND && document.metadata.preview) {
    const { sourceId, assetId } = document.metadata.preview;
    requiredKeys.add(`image\0${sourceId}\0${assetId}`);
  }
  for (const dependency of collectTypefaceDependencies(
    document.scene.blocks,
    document.kind === EDITX_TEMPLATE_KIND && document.schemaVersion !== 1 ? document.variables : [],
  )) {
    requiredKeys.add(
      dependency.type === "exact"
        ? `font\0${dependency.reference.sourceId}\0${dependency.reference.typefaceId}\0${dependency.reference.faceId}`
        : `legacy-font\0${dependency.family}`,
    );
  }
  if (
    accounted.size !==
      resources.images.length + resources.fonts.length + resources.missing.length ||
    accounted.size !== requiredKeys.size ||
    [...accounted].some((key) => !requiredKeys.has(key))
  )
    invalid("Resources do not exactly match document references");
}

function resourceKey(resource: PortableArchiveMissingResource["resource"]): string {
  if (resource.type === "image") return `image\0${resource.sourceId}\0${resource.assetId}`;
  if (resource.type === "font")
    return `font\0${resource.sourceId}\0${resource.typefaceId}\0${resource.faceId}`;
  return `${resource.type}\0${"url" in resource ? resource.url : resource.family}`;
}

function required(entries: ReadonlyMap<string, Uint8Array>, path: string): Uint8Array {
  const value = entries.get(path);
  if (!value) throw new EditxArchiveError("MISSING_MEMBER", `Missing archive member: ${path}`);
  return value;
}
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function invalid(message: string): never {
  throw new EditxArchiveError("INVALID_MANIFEST", message, {
    entryPath: EDITX_ARCHIVE_PATHS.resourcesManifest,
  });
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
