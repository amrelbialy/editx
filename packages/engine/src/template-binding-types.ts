import type { TextRunStyle } from "./block";

export const TEXT_BINDING_PROPERTY = "text" as const;

export interface TemplateTextStylePatternSegment {
  readonly weight: number;
  readonly style: TextRunStyle;
}

export type TemplateTextStylePattern = readonly TemplateTextStylePatternSegment[];

export interface TemplateBindingDefinition {
  readonly variableId: string;
  readonly blockId: number;
  readonly property: typeof TEXT_BINDING_PROPERTY;
}

export interface TemplateBinding extends TemplateBindingDefinition {
  readonly id: string;
  readonly stylePattern: TemplateTextStylePattern;
}
