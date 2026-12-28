import type { BlockData } from "./block/block.types";
import { readDocumentBlocks } from "./document-block-validation";
import { validateBlockGraph } from "./document-graph-validation";
import { cloneDocumentMetadata, cloneTemplateMetadata } from "./document-json";
import {
  EDITX_DOCUMENT_KIND,
  EDITX_DOCUMENT_SCHEMA_VERSION,
  EDITX_TEMPLATE_KIND,
  EDITX_TEMPLATE_SCHEMA_VERSION,
} from "./document-types";
import {
  hasOwn,
  isNullableId,
  isRecord,
  isString,
  ValidationContext,
} from "./document-validation-context";
import { collectBindingIds, readVersionedImageBindings } from "./image-binding-validation";
import { readVersionedInlineTextBindings } from "./inline-text-binding-validation";
import { readVersionedPropertyBindings } from "./property-binding-validation";
import type { TemplateBinding } from "./template-binding-types";
import { readBindings } from "./template-binding-validation";
import type { TemplateVariable } from "./template-variable-types";
import { readVariables } from "./template-variable-validation";

interface LegacySceneFields {
  readonly blocks: BlockData[];
  readonly activeSceneId?: number | null;
  readonly activePageId?: number | null;
}

export type ValidatedLegacyScene = LegacySceneFields &
  ({ readonly version: 1 } | { readonly version: 2 });

function validateSceneReference(
  blocks: Map<number, BlockData>,
  sceneId: number | null,
  context: ValidationContext,
): void {
  if (sceneId === null) return;
  const scene = blocks.get(sceneId);
  if (!scene) context.fail("MISSING_BLOCK_REFERENCE", `Scene ${sceneId} does not exist`);
  else if (scene.type !== "scene")
    context.fail("INVALID_BLOCK_TYPE", `Scene ${sceneId} is not a scene`);
}

function readId(value: unknown, context: ValidationContext): number | null {
  if (isNullableId(value)) return value;
  context.fail(
    "INVALID_FIELD",
    "Reference must be a non-negative allocatable safe integer or null",
  );
  context.throwIfInvalid();
  return null;
}

function readBlocks(value: unknown, context: ValidationContext): BlockData[] {
  const blocks = readDocumentBlocks(value, context);
  validateBlockGraph(blocks, context);
  return blocks;
}

function readTemplateVariables(
  payload: Record<string, unknown>,
  context: ValidationContext,
): readonly TemplateVariable[] {
  if (payload.schemaVersion === 1) return Object.freeze([]);
  if (hasOwn(payload, "variables")) {
    return readVariables(payload.variables, context.at("variables"));
  }

  context.at("variables").fail("MISSING_FIELD", "Template variables are required");
  return Object.freeze([]);
}

function readTemplateBindings(
  payload: Record<string, unknown>,
  variables: readonly TemplateVariable[],
  blocks: readonly BlockData[],
  context: ValidationContext,
): readonly TemplateBinding[] {
  if (payload.schemaVersion === 1 || payload.schemaVersion === 2) return Object.freeze([]);
  if (hasOwn(payload, "bindings"))
    return readBindings(
      payload.bindings,
      variables,
      blocks,
      context.at("bindings"),
      payload.schemaVersion === EDITX_TEMPLATE_SCHEMA_VERSION,
    );
  context.at("bindings").fail("MISSING_FIELD", "Template bindings are required");
  return Object.freeze([]);
}

export function validateDocument(payload: Record<string, unknown>) {
  const context = new ValidationContext();
  if (!hasOwn(payload, "kind"))
    context.at("kind").fail("MISSING_FIELD", "Document kind is required");
  else if (payload.kind !== EDITX_DOCUMENT_KIND && payload.kind !== EDITX_TEMPLATE_KIND)
    context.at("kind").fail("UNSUPPORTED_KIND", "Unsupported document kind");
  if (!hasOwn(payload, "schemaVersion"))
    context.at("schemaVersion").fail("MISSING_FIELD", "Document schema version is required");
  else if (
    payload.kind === EDITX_TEMPLATE_KIND
      ? payload.schemaVersion !== 1 &&
        payload.schemaVersion !== 2 &&
        payload.schemaVersion !== 3 &&
        payload.schemaVersion !== 4 &&
        payload.schemaVersion !== 5 &&
        payload.schemaVersion !== 6 &&
        payload.schemaVersion !== EDITX_TEMPLATE_SCHEMA_VERSION
      : payload.schemaVersion !== EDITX_DOCUMENT_SCHEMA_VERSION
  )
    context.at("schemaVersion").fail("UNSUPPORTED_VERSION", "Unsupported document schema version");
  context.throwIfInvalid();
  context.field(payload, "id", isString, "Document id must be a non-empty string");
  if (payload.id === "")
    context.at("id").fail("INVALID_FIELD", "Document id must be a non-empty string");
  context.field(payload, "metadata", isRecord, "Document metadata must be a JSON object");
  context.field(payload, "scene", isRecord, "Document scene must be an object");
  context.throwIfInvalid();
  // Retain the checked shape explicitly rather than casting parsed input.
  if (typeof payload.id !== "string" || !isRecord(payload.scene)) {
    throw new TypeError("Invalid validated document header");
  }
  const metadata =
    payload.kind === EDITX_TEMPLATE_KIND
      ? cloneTemplateMetadata(payload.metadata, context.at("metadata"))
      : cloneDocumentMetadata(payload.metadata, context.at("metadata"));
  const variables =
    payload.kind === EDITX_TEMPLATE_KIND
      ? readTemplateVariables(payload, context)
      : Object.freeze([]);
  const sceneContext = context.at("scene");
  sceneContext.field(
    payload.scene,
    "rootSceneId",
    isNullableId,
    "Document rootSceneId must be a valid block ID or null",
  );
  sceneContext.field(
    payload.scene,
    "blocks",
    Array.isArray,
    "Document scene must contain a blocks array",
  );
  context.throwIfInvalid();
  const rootSceneId = readId(payload.scene.rootSceneId, sceneContext.at("rootSceneId"));
  const blocks = readBlocks(payload.scene.blocks, sceneContext.at("blocks"));
  const bindings =
    payload.kind === EDITX_TEMPLATE_KIND
      ? readTemplateBindings(payload, variables, blocks, context)
      : Object.freeze([]);
  const inlineTextBindings =
    payload.kind === EDITX_TEMPLATE_KIND
      ? readVersionedInlineTextBindings(payload, variables, blocks, bindings, context)
      : Object.freeze([]);
  const propertyBindings =
    payload.kind === EDITX_TEMPLATE_KIND
      ? readVersionedPropertyBindings(
          payload,
          variables,
          blocks,
          new Set([
            ...bindings.map((binding) => binding.id),
            ...inlineTextBindings.map((binding) => binding.id),
          ]),
          context,
        )
      : Object.freeze([]);
  const imageBindings =
    payload.kind === EDITX_TEMPLATE_KIND
      ? readVersionedImageBindings(
          payload,
          variables,
          blocks,
          collectBindingIds(bindings, inlineTextBindings, propertyBindings),
          context,
        )
      : Object.freeze([]);
  const candidate = new Map(blocks.map((block) => [block.id, block]));
  validateSceneReference(candidate, rootSceneId, sceneContext.at("rootSceneId"));
  context.throwIfInvalid();
  const scene = { rootSceneId, blocks };
  return payload.kind === EDITX_TEMPLATE_KIND
    ? {
        kind: EDITX_TEMPLATE_KIND,
        schemaVersion: payload.schemaVersion as
          | 1
          | 2
          | 3
          | 4
          | 5
          | 6
          | typeof EDITX_TEMPLATE_SCHEMA_VERSION,
        id: payload.id,
        metadata: metadata as ReturnType<typeof cloneTemplateMetadata>,
        variables,
        bindings,
        inlineTextBindings,
        propertyBindings,
        imageBindings,
        scene,
      }
    : {
        kind: EDITX_DOCUMENT_KIND,
        schemaVersion: EDITX_DOCUMENT_SCHEMA_VERSION,
        id: payload.id,
        metadata: metadata as ReturnType<typeof cloneDocumentMetadata>,
        scene,
      };
}

function readLegacyVersion(payload: Record<string, unknown>, context: ValidationContext): 1 | 2 {
  if (!hasOwn(payload, "version"))
    context.at("version").fail("MISSING_FIELD", "Scene version is required");
  else if (payload.version === 1 || payload.version === 2) return payload.version;
  else context.at("version").fail("UNSUPPORTED_VERSION", "Unsupported scene version");
  context.throwIfInvalid();
  throw new TypeError("Invalid validated scene version");
}

export function validateLegacyScene(payload: unknown): ValidatedLegacyScene {
  const context = new ValidationContext();
  if (!isRecord(payload)) {
    context.fail("INVALID_FIELD", "Scene payload must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid scene payload");
  }
  const version = readLegacyVersion(payload, context);
  context.field(payload, "blocks", Array.isArray, "Invalid scene data: missing blocks array");
  const sceneId = readId(payload.activeSceneId ?? null, context.at("activeSceneId"));
  const requestedPageId = readId(payload.activePageId ?? null, context.at("activePageId"));
  context.throwIfInvalid();
  const blocks = readBlocks(payload.blocks, context.at("blocks"));
  const candidate = new Map(blocks.map((block) => [block.id, block]));
  validateSceneReference(candidate, sceneId, context.at("activeSceneId"));
  if (requestedPageId !== null) {
    const page = candidate.get(requestedPageId);
    const field = context.at("activePageId");
    if (!page) field.fail("MISSING_BLOCK_REFERENCE", `Page ${requestedPageId} does not exist`);
    else if (page.type !== "page")
      field.fail("INVALID_BLOCK_TYPE", `Block ${requestedPageId} is not a page`);
    else if (
      sceneId === null ||
      page.parentId !== sceneId ||
      !candidate.get(sceneId)?.children.includes(page.id)
    )
      field.fail("INVALID_BLOCK_OWNERSHIP", "Active page must belong to the active scene");
  }
  context.throwIfInvalid();
  return {
    version,
    blocks,
    ...(hasOwn(payload, "activeSceneId") ? { activeSceneId: sceneId } : {}),
    ...(hasOwn(payload, "activePageId") ? { activePageId: requestedPageId } : {}),
  };
}
