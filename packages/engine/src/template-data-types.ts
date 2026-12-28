import type { TemplateVariable, TemplateVariableDefinition } from "./template-variable-types";

export type ApplyDataMode = "partial" | "complete";
export type VariableChangeSource = "apply-data" | "direct" | "mixed";

export type TemplateDataRecord = Readonly<
  Record<string, TemplateVariableDefinition["defaultValue"] | undefined>
>;

export type ApplyDataErrorCode =
  | "UNKNOWN_KEY"
  | "UNDEFINED_VALUE"
  | "INVALID_VALUE"
  | "REQUIRED_VALUE"
  | "INVALID_TARGET"
  | "IMAGE_NOT_READY"
  | "STALE_STATE";

export interface ApplyDataError {
  readonly key: string;
  readonly code: ApplyDataErrorCode;
  readonly message: string;
  readonly bindingId?: string;
}

export interface ApplyDataResult {
  readonly applied: boolean;
  readonly success: boolean;
  readonly errors: readonly ApplyDataError[];
}

export interface TemplatePreflightReport {
  readonly ready: boolean;
  readonly errors: readonly ApplyDataError[];
  readonly unresolvedRequiredVariables: readonly import("./inline-text-binding-types").UnresolvedRequiredVariable[];
  readonly unresolvedImagePlaceholders: readonly import("./image-placeholder-types").ImagePlaceholder[];
}

type VariableChangeFor<T extends TemplateVariable> = {
  readonly variableId: string;
  readonly key: string;
  readonly type: T["type"];
  readonly before: T["currentValue"];
  readonly after: T["currentValue"];
};

export type TemplateVariableChange = {
  [Type in TemplateVariable["type"]]: VariableChangeFor<Extract<TemplateVariable, { type: Type }>>;
}[TemplateVariable["type"]];

export interface TemplateVariableChangesEvent {
  readonly transactionId: number;
  readonly documentId: string;
  readonly origin: "edit" | "undo" | "redo";
  readonly source: VariableChangeSource;
  readonly changes: readonly TemplateVariableChange[];
}

export type TemplateVariableChangesCallback = (event: TemplateVariableChangesEvent) => void;
