import type {
  DocumentMetadata,
  DocumentProperties,
  JsonObject,
  JsonValue,
  TemplateMetadata,
} from "./document-types";
import { EDITX_DOCUMENT_KIND, EDITX_TEMPLATE_KIND } from "./document-types";
import { hasOwn, isRecord, isString, ValidationContext } from "./document-validation-context";

type JsonContainer = { [key: string]: JsonValue } | JsonValue[];

/** Clone and freeze without recursive calls, including deeply nested host metadata. */
export function cloneDocumentMetadata(
  value: unknown,
  context = new ValidationContext().at("metadata"),
): DocumentMetadata {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Document metadata must be a JSON object");
    context.throwIfInvalid();
    throw new TypeError("Invalid document metadata");
  }
  const root: { [key: string]: JsonValue } = {};
  const seen = new WeakSet<object>();
  const stack: {
    input: object;
    output: JsonContainer;
    context: ValidationContext;
    exit?: boolean;
  }[] = [{ input: value, output: root, context }];
  while (stack.length) {
    const current = stack.pop()!;
    if (current.exit) {
      Object.freeze(current.output);
      seen.delete(current.input);
      continue;
    }
    const prototype = Object.getPrototypeOf(current.input);
    if (
      seen.has(current.input) ||
      (!Array.isArray(current.input) && prototype !== Object.prototype && prototype !== null) ||
      Reflect.ownKeys(current.input).some((key) => typeof key === "symbol")
    ) {
      current.context.fail("INVALID_FIELD", "Document metadata must contain acyclic JSON values");
      continue;
    }
    seen.add(current.input);
    stack.push({ ...current, exit: true });
    for (const [key, item] of Object.entries(current.input)) {
      const childContext = current.context.at(Array.isArray(current.input) ? Number(key) : key);
      let cloned: JsonValue;
      if (item === null || typeof item === "string" || typeof item === "boolean") {
        cloned = item;
      } else if (typeof item === "number" && Number.isFinite(item)) {
        cloned = item;
      } else if (item !== null && typeof item === "object") {
        const child: JsonContainer = Array.isArray(item) ? [] : {};
        cloned = child;
        stack.push({ input: item, output: child, context: childContext });
      } else {
        childContext.fail("INVALID_FIELD", "Document metadata must contain finite JSON values");
        continue;
      }
      Object.defineProperty(current.output, key, {
        value: cloned,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  }
  context.throwIfInvalid();
  return root satisfies JsonObject;
}

export function cloneTemplateMetadata(
  value: unknown,
  context = new ValidationContext().at("metadata"),
): TemplateMetadata {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Template metadata must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid template metadata");
  }
  context.field(value, "name", isString, "Template name must be a string");
  context.field(value, "description", isString, "Template description must be a string");
  context.field(value, "tags", Array.isArray, "Template tags must be an array");
  if (Array.isArray(value.tags)) {
    value.tags.forEach((tag, index) => {
      if (typeof tag !== "string")
        context.at("tags").at(index).fail("INVALID_FIELD", "Template tags must be strings");
    });
  }
  if (!hasOwn(value, "preview")) {
    context.at("preview").fail("MISSING_FIELD", "Template preview is required");
  } else if (value.preview !== null && !isRecord(value.preview)) {
    context
      .at("preview")
      .fail("INVALID_FIELD", "Template preview must be an asset reference or null");
  } else if (isRecord(value.preview)) {
    const preview = context.at("preview");
    preview.field(value.preview, "sourceId", isString, "Preview sourceId must be a string");
    preview.field(value.preview, "assetId", isString, "Preview assetId must be a string");
    if (value.preview.sourceId === "")
      preview.at("sourceId").fail("INVALID_FIELD", "Preview sourceId must not be empty");
    if (value.preview.assetId === "")
      preview.at("assetId").fail("INVALID_FIELD", "Preview assetId must not be empty");
  }
  context.throwIfInvalid();
  const preview = value.preview as { sourceId: string; assetId: string } | null;
  return Object.freeze({
    name: value.name as string,
    description: value.description as string,
    tags: Object.freeze([...(value.tags as string[])]),
    preview:
      preview === null
        ? null
        : Object.freeze({ sourceId: preview.sourceId, assetId: preview.assetId }),
  });
}

export function cloneDocumentProperties(
  value: unknown,
  context = new ValidationContext(),
): DocumentProperties {
  if (!isRecord(value)) {
    context.fail("INVALID_FIELD", "Document properties must be an object");
    context.throwIfInvalid();
    throw new TypeError("Invalid document properties");
  }
  if (!hasOwn(value, "kind")) context.at("kind").fail("MISSING_FIELD", "Document kind is required");
  else if (value.kind !== EDITX_DOCUMENT_KIND && value.kind !== EDITX_TEMPLATE_KIND)
    context.at("kind").fail("UNSUPPORTED_KIND", "Unsupported document kind");
  if (!hasOwn(value, "metadata"))
    context.at("metadata").fail("MISSING_FIELD", "Document metadata is required");
  context.throwIfInvalid();
  return value.kind === EDITX_TEMPLATE_KIND
    ? Object.freeze({
        kind: EDITX_TEMPLATE_KIND,
        metadata: cloneTemplateMetadata(value.metadata, context.at("metadata")),
      })
    : Object.freeze({
        kind: EDITX_DOCUMENT_KIND,
        metadata: cloneDocumentMetadata(value.metadata, context.at("metadata")),
      });
}
