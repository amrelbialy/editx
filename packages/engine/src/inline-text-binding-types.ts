import type { TextRunStyle } from "./block";
import type { TemplateTextStylePattern } from "./template-binding-types";
import type { TemplateVariable } from "./template-variable-types";

export interface TemplateInlineTextLiteralSegment {
  readonly kind: "literal";
  readonly text: string;
  readonly style: TextRunStyle;
}

export interface TemplateInlineTextVariableSegment {
  readonly kind: "variable";
  readonly variableId: string;
  readonly stylePattern: TemplateTextStylePattern;
}

export type TemplateInlineTextSegment =
  | TemplateInlineTextLiteralSegment
  | TemplateInlineTextVariableSegment;

export type TemplateInlineTextSource = readonly TemplateInlineTextSegment[];

export interface TemplateInlineTextBindingDefinition {
  readonly blockId: number;
  readonly property: "text";
  readonly source: TemplateInlineTextSource;
}

export interface TemplateInlineTextBinding extends TemplateInlineTextBindingDefinition {
  readonly id: string;
}

export type TemplateVariableSourceLocation =
  | {
      readonly kind: "binding";
      readonly bindingId: string;
      readonly blockId: number;
    }
  | {
      readonly kind: "inline-text-binding";
      readonly bindingId: string;
      readonly blockId: number;
      readonly segmentIndex: number;
    }
  | {
      readonly kind: "image-binding";
      readonly bindingId: string;
      readonly blockId: number;
      readonly property: "imageSource" | "fillImageSource";
    }
  | {
      readonly kind: "property-binding";
      readonly bindingId: string;
      readonly blockId: number;
      readonly property: import("./property-binding-types").TemplateBindableProperty;
    };

export interface UnresolvedRequiredVariable {
  readonly variable: TemplateVariable;
  readonly locations: readonly TemplateVariableSourceLocation[];
}
