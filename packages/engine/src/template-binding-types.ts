import type { TextRunStyle } from "./block";

export const TEXT_BINDING_PROPERTY = "text" as const;

export interface TemplateTextStylePatternSegment {
  readonly weight: number;
  readonly style: TextRunStyle;
}

export type TemplateTextStylePattern = readonly TemplateTextStylePatternSegment[];

export type TemplateBindingDirection = "one-way" | "two-way";
export type TemplateTextBindingDirection = TemplateBindingDirection;

export interface TemplateBindingDefinition {
  readonly variableId: string;
  readonly blockId: number;
  readonly property: typeof TEXT_BINDING_PROPERTY;
  readonly direction?: TemplateTextBindingDirection;
}

export interface TemplateBinding extends Omit<TemplateBindingDefinition, "direction"> {
  readonly id: string;
  readonly direction: TemplateTextBindingDirection;
  readonly stylePattern: TemplateTextStylePattern;
}
