import { ValidationContext } from "./document-validation-context";
import { DocumentValidationError } from "./document-validation-error";
import type { ApplyDataError, ApplyDataMode, TemplateDataRecord } from "./template-data-types";
import type { TemplateVariable } from "./template-variable-types";
import { cloneVariableValue, createVariableSnapshot } from "./template-variable-validation";

export function validateRecord(
  current: readonly TemplateVariable[],
  record: TemplateDataRecord,
  mode: ApplyDataMode,
  errors: ApplyDataError[],
): readonly TemplateVariable[] | null {
  if (record === null || typeof record !== "object" || Array.isArray(record)) {
    errors.push(dataError("", "INVALID_VALUE", "Template data must be a record"));
    return null;
  }
  const byKey = new Map(current.map((variable) => [variable.key, variable]));
  const supplied = new Map<string, TemplateVariable["currentValue"]>();
  for (const key of Object.getOwnPropertyNames(record)) {
    const variable = byKey.get(key);
    if (!variable) {
      errors.push(dataError(key, "UNKNOWN_KEY", `Unknown template variable key ${key}`));
      continue;
    }
    const value = record[key];
    if (value === undefined) {
      errors.push(dataError(key, "UNDEFINED_VALUE", "Template values cannot be undefined"));
      continue;
    }
    try {
      supplied.set(key, cloneVariableValue(value, variable, new ValidationContext().at(key)));
    } catch (cause) {
      if (!(cause instanceof DocumentValidationError)) throw cause;
      errors.push(
        dataError(key, "INVALID_VALUE", `Invalid value for ${variable.type} variable ${key}`),
      );
    }
  }
  const prospective = current.map((variable) => {
    const value = supplied.get(variable.key);
    return value === undefined ? variable : createVariableSnapshot(variable, variable.id, value);
  });
  if (mode === "complete") {
    for (const variable of prospective)
      if (variable.required && variable.currentValue === null)
        errors.push(dataError(variable.key, "REQUIRED_VALUE", "Required variable is null"));
  }
  return Object.freeze(prospective);
}

export function dataError(
  key: string,
  code: ApplyDataError["code"],
  message: string,
  bindingId?: string,
): ApplyDataError {
  return Object.freeze({ key, code, message, ...(bindingId ? { bindingId } : {}) });
}
