import { EDITX_TEMPLATE_KIND, type EditxNativeDocument } from "../document-types";
import type { EngineCore } from "../engine-core";
import { collectImageDependencies, type ImageAssetDependency } from "../image-asset-dependencies";
import { imageAssetKey } from "../image-asset-key";
import { collectTypefaceDependencies } from "../typeface-dependencies";
import { writeArchiveZip } from "./archive-codec";
import { EDITX_ARCHIVE_LIMITS } from "./archive-limits";
import {
  EDITX_ARCHIVE_KIND,
  EDITX_ARCHIVE_PATHS,
  EDITX_PORTABLE_ARCHIVE_SCHEMA_VERSION,
  type EditxArchiveEmbeddedFontV2,
  type EditxArchiveEmbeddedImageV2,
  type EditxArchiveManifestV2,
  type EditxArchiveResourcesManifestV2,
  type PortableArchiveMissingResource,
  type SavePortableArchiveOptions,
  type SavePortableArchiveResult,
} from "./archive-types";
import { validateNativeDocument, validatePng } from "./archive-validation";
import { PortableArchiveDependencyError } from "./portable-archive-error";
import {
  decodeIntrinsicImageData,
  validatePortableFont,
  validatePortableImage,
  validatePortableImageStructure,
} from "./portable-resource-validation";
import { sha256 } from "./sha256";
import { addTemplateImageDependencies } from "./template-variable-dependencies";

const encoder = new TextEncoder();

export async function createPortableArchive(
  engine: EngineCore,
  documentJson: string,
  options: SavePortableArchiveOptions = {},
): Promise<SavePortableArchiveResult> {
  const documentBytes = encoder.encode(documentJson);
  if (documentBytes.length > EDITX_ARCHIVE_LIMITS.documentBytes)
    throw new RangeError("documentBytes exceeded");
  const { document } = validateNativeDocument(documentBytes);
  if (options.preview) validatePng(options.preview);
  const images: EditxArchiveEmbeddedImageV2[] = [];
  const fonts: EditxArchiveEmbeddedFontV2[] = [];
  const missing: PortableArchiveMissingResource[] = [];
  const members = new Map<string, Uint8Array>();

  for (const dependency of collectPortableImageDependencies(document)) {
    if (dependency.type === "url") {
      const intrinsic = decodeIntrinsicImageData(dependency.url);
      try {
        if (!intrinsic) throw new Error("Image data is not supported base64");
        await validatePortableImage(intrinsic.bytes, intrinsic.mimeType);
      } catch (cause) {
        missing.push({
          resource: { type: "image-url", url: dependency.url },
          reason: dependency.url.startsWith("data:") ? "invalid-inline-data" : "external-url",
          message:
            cause instanceof Error
              ? cause.message
              : "Only valid intrinsic image data is portable without a resolver",
        });
      }

      continue;
    }
    try {
      const resolved = await engine.imageAsset._resolveForArchive(dependency.reference);
      await validatePortableImage(resolved.bytes, resolved.mimeType);
      const digest = sha256(resolved.bytes);
      const member = `assets/${digest}.bin`;
      members.set(member, resolved.bytes);
      images.push({
        type: "image",
        ...dependency.reference,
        member,
        digest,
        byteLength: resolved.bytes.length,
        mimeType: resolved.mimeType,
      });
    } catch (cause) {
      missing.push({
        resource: { type: "image", ...dependency.reference },
        reason:
          cause instanceof Error && cause.message.includes("must return bytes")
            ? "resolver-returned-url"
            : "unresolved",
        message: cause instanceof Error ? cause.message : "Image resolution failed",
      });
    }
  }

  for (const dependency of collectTypefaceDependencies(
    document.scene.blocks,
    document.kind === EDITX_TEMPLATE_KIND && document.schemaVersion === 2 ? document.variables : [],
  )) {
    if (dependency.type === "legacy") {
      missing.push({
        resource: { type: "legacy-font", family: dependency.family },
        reason: "legacy-font",
        message: "Legacy font families cannot prove offline availability",
      });
      continue;
    }
    try {
      const resolved = await engine.typeface._resolveForArchive(dependency.reference);
      if (resolved.embeddingPermission !== "allowed") {
        missing.push({
          resource: { type: "font", ...dependency.reference },
          reason:
            resolved.embeddingPermission === "forbidden"
              ? "embedding-forbidden"
              : "embedding-permission-unknown",
          message: "Font embedding requires explicit allowed permission",
        });
        continue;
      }
      await validatePortableFont(
        resolved.bytes,
        dependency.reference,
        resolved.definition,
        resolved.face,
      );
      const digest = sha256(resolved.bytes);
      const member = `fonts/${digest}.bin`;
      members.set(member, resolved.bytes);
      fonts.push({
        type: "font",
        ...dependency.reference,
        member,
        digest,
        byteLength: resolved.bytes.length,
        embeddingPermission: "allowed",
        family: resolved.definition.family,
        weight: resolved.face.weight,
        style: resolved.face.style,
      });
    } catch (cause) {
      missing.push({
        resource: { type: "font", ...dependency.reference },
        reason:
          cause instanceof Error && cause.message.includes("must return bytes")
            ? "resolver-returned-url"
            : "unresolved",
        message: cause instanceof Error ? cause.message : "Font resolution failed",
      });
    }
  }

  const resources: EditxArchiveResourcesManifestV2 = {
    kind: "editx-resources-manifest",
    schemaVersion: 1,
    images,
    fonts,
    missing,
  };
  const report = { selfContained: missing.length === 0, resources };
  if (missing.length > 0 && options.mode !== "allow-partial") {
    throw new PortableArchiveDependencyError(report);
  }
  const manifest: EditxArchiveManifestV2 = {
    kind: EDITX_ARCHIVE_KIND,
    schemaVersion: EDITX_PORTABLE_ARCHIVE_SCHEMA_VERSION,
    selfContained: report.selfContained,
    members: {
      document: EDITX_ARCHIVE_PATHS.document,
      resourcesManifest: EDITX_ARCHIVE_PATHS.resourcesManifest,
      ...(options.preview ? { preview: EDITX_ARCHIVE_PATHS.preview } : {}),
    },
  };
  const entries = [
    { path: EDITX_ARCHIVE_PATHS.manifest, bytes: json(manifest), store: false },
    { path: EDITX_ARCHIVE_PATHS.document, bytes: documentBytes, store: false },
    { path: EDITX_ARCHIVE_PATHS.resourcesManifest, bytes: json(resources), store: false },
    ...[...members]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([path, bytes]) => ({ path, bytes, store: true })),
    ...(options.preview
      ? [{ path: EDITX_ARCHIVE_PATHS.preview, bytes: options.preview, store: true }]
      : []),
  ];
  return { bytes: writeArchiveZip(entries), report };
}

function collectPortableImageDependencies(document: EditxNativeDocument): ImageAssetDependency[] {
  const dependencies = addTemplateImageDependencies(
    document,
    collectImageDependencies(document.scene.blocks),
  );
  const preview = document.kind === EDITX_TEMPLATE_KIND ? document.metadata.preview : null;
  if (!preview) return dependencies;
  const key = imageAssetKey(preview);
  const existing = dependencies.find(
    (dependency) => dependency.type === "asset" && imageAssetKey(dependency.reference) === key,
  );
  if (existing) {
    return dependencies.map((dependency) =>
      dependency === existing
        ? Object.freeze({
            ...dependency,
            usages: Object.freeze([
              ...dependency.usages,
              Object.freeze({ property: "metadata/preview" as const }),
            ]),
          })
        : dependency,
    );
  }
  return [
    ...dependencies,
    Object.freeze({
      type: "asset",
      reference: Object.freeze({ ...preview }),
      usages: Object.freeze([Object.freeze({ property: "metadata/preview" as const })]),
    }),
  ];
}

function json(value: unknown): Uint8Array {
  const bytes = encoder.encode(JSON.stringify(value));
  if (bytes.length > EDITX_ARCHIVE_LIMITS.manifestBytes)
    throw new RangeError("manifestBytes exceeded");
  return bytes;
}

export function validIntrinsicImageData(source: string): boolean {
  const intrinsic = decodeIntrinsicImageData(source);
  if (!intrinsic) return false;
  try {
    validatePortableImageStructure(intrinsic.bytes, intrinsic.mimeType);
    return true;
  } catch {
    return false;
  }
}
