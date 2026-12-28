import type { BlockData } from "./block/block.types";
import { EDITX_TEMPLATE_SCHEMA_VERSION } from "./document-types";
import { hasOwn, type ValidationContext } from "./document-validation-context";
import type { TemplateBinding } from "./template-binding-types";
import { readBindings } from "./template-binding-validation";
import type { TemplateVariable } from "./template-variable-types";
import { readVariables } from "./template-variable-validation";

export function readTemplateVariables(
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

export function readTemplateBindings(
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
