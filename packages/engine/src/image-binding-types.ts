import type { ImageSource } from "./block";

export type TemplateImageBindingTarget = "imageSource" | "fillImageSource";
export type TemplateImageBindingProperty = TemplateImageBindingTarget;

export interface TemplateImageBindingDefinition {
  readonly variableId: string;
  /** Public owner block ID (never a fill sub-block ID). */
  readonly blockId: number;
  readonly property: TemplateImageBindingProperty;
}

export interface TemplateImageBinding extends TemplateImageBindingDefinition {
  readonly id: string;
  readonly authoredSource: ImageSource;
}
