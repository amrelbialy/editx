import type { Color, TextRun } from "./block";
import type { ImageAssetReference } from "./image-asset-types";

interface TemplateVariableDefinitionBase {
  readonly key: string;
  readonly required: boolean;
}

export interface TextVariableDefinition extends TemplateVariableDefinitionBase {
  readonly type: "text";
  readonly defaultValue: string | null;
}

export interface RichTextVariableDefinition extends TemplateVariableDefinitionBase {
  readonly type: "rich-text";
  readonly defaultValue: readonly TextRun[] | null;
}

export interface ImageVariableDefinition extends TemplateVariableDefinitionBase {
  readonly type: "image";
  readonly defaultValue: ImageAssetReference | null;
}

export interface ColorVariableDefinition extends TemplateVariableDefinitionBase {
  readonly type: "color";
  readonly defaultValue: Color | null;
}

export interface NumberVariableDefinition extends TemplateVariableDefinitionBase {
  readonly type: "number";
  readonly defaultValue: number | null;
}

export interface BooleanVariableDefinition extends TemplateVariableDefinitionBase {
  readonly type: "boolean";
  readonly defaultValue: boolean | null;
}

export interface EnumVariableDefinition extends TemplateVariableDefinitionBase {
  readonly type: "enum";
  readonly options: readonly string[];
  readonly defaultValue: string | null;
}

export type TemplateVariableDefinition =
  | TextVariableDefinition
  | RichTextVariableDefinition
  | ImageVariableDefinition
  | ColorVariableDefinition
  | NumberVariableDefinition
  | BooleanVariableDefinition
  | EnumVariableDefinition;

export type TemplateVariableValue<T extends TemplateVariableDefinition> = T["defaultValue"];

type TemplateVariableFor<T extends TemplateVariableDefinition> = T & {
  readonly id: string;
  readonly currentValue: T["defaultValue"];
};

export type TemplateVariable = {
  [Type in TemplateVariableDefinition["type"]]: TemplateVariableFor<
    Extract<TemplateVariableDefinition, { readonly type: Type }>
  >;
}[TemplateVariableDefinition["type"]];

export type TemplateErrorCode =
  | "NOT_A_TEMPLATE"
  | "VARIABLE_NOT_FOUND"
  | "BINDING_NOT_FOUND"
  | "BLOCK_NOT_FOUND"
  | "INVALID_BINDING"
  | "BOUND_PROPERTY"
  | "IMAGE_READINESS_REQUIRED";

export class TemplateError extends Error {
  constructor(
    readonly code: TemplateErrorCode,
    message: string,
    readonly variableId?: string,
  ) {
    super(message);
    this.name = "TemplateError";
  }
}

export { TemplateError as TemplateVariableError };
