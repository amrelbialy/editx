import type { ImageSource } from "./block";
import type { TemplateBindingDirection } from "./template-binding-types";

export type TemplateImageBindingTarget = "imageSource" | "fillImageSource";
export type TemplateImageBindingProperty = TemplateImageBindingTarget;

export interface TemplateImageBindingDefinition {
  readonly variableId: string;
  /** Public owner block ID (never a fill sub-block ID). */
  readonly blockId: number;
  readonly property: TemplateImageBindingProperty;
  readonly direction?: TemplateBindingDirection;
}

export interface TemplateImageBinding extends Omit<TemplateImageBindingDefinition, "direction"> {
  readonly id: string;
  readonly direction: TemplateBindingDirection;
  readonly authoredSource: ImageSource;
}
