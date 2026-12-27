import type { Color } from "./block";

export type TemplateBindableProperty =
  | "fillColor"
  | "strokeColor"
  | "opacity"
  | "strokeWidth"
  | "visible";

interface PropertyBindingBase<P extends TemplateBindableProperty, V> {
  readonly id: string;
  readonly variableId: string;
  readonly blockId: number;
  readonly property: P;
  readonly authoredValue: V;
}

export type TemplatePropertyBinding =
  | PropertyBindingBase<"fillColor", Color>
  | PropertyBindingBase<"strokeColor", Color>
  | PropertyBindingBase<"opacity", number>
  | PropertyBindingBase<"strokeWidth", number>
  | PropertyBindingBase<"visible", boolean>;

export type TemplatePropertyBindingDefinition = Pick<
  TemplatePropertyBinding,
  "variableId" | "blockId" | "property"
>;

export interface TemplateBindablePropertyInfo {
  readonly property: TemplateBindableProperty;
  readonly variableType: "color" | "number" | "boolean";
}

export const TEMPLATE_BINDABLE_PROPERTIES: readonly TemplateBindablePropertyInfo[] = Object.freeze([
  Object.freeze({ property: "fillColor", variableType: "color" as const }),
  Object.freeze({ property: "strokeColor", variableType: "color" as const }),
  Object.freeze({ property: "opacity", variableType: "number" as const }),
  Object.freeze({ property: "strokeWidth", variableType: "number" as const }),
  Object.freeze({ property: "visible", variableType: "boolean" as const }),
]);
