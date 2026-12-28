import type { ReadonlyBlockData } from "./block";
import type { TemplateImageBinding } from "./image-binding-types";
import type { ImagePlaceholder } from "./image-placeholder-types";
import type { TemplateInlineTextBinding } from "./inline-text-binding-types";
import type { TemplatePropertyBinding } from "./property-binding-types";
import type { TemplateBinding } from "./template-binding-types";
import type { TemplateVariable } from "./template-variable-types";

export const EDITX_DOCUMENT_KIND = "editx-document" as const;
export const EDITX_DOCUMENT_SCHEMA_VERSION = 1 as const;
export const EDITX_TEMPLATE_KIND = "editx-template" as const;
export const EDITX_TEMPLATE_SCHEMA_VERSION = 9 as const;

export type JsonPrimitive = string | number | boolean | null;

export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

export type JsonObject = {
  readonly [key: string]: JsonValue;
};

export type DocumentMetadata = JsonObject;

export interface TemplatePreviewReference {
  readonly sourceId: string;
  readonly assetId: string;
}

export interface TemplateMetadata {
  readonly name: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly preview: TemplatePreviewReference | null;
}

export type DocumentProperties =
  | {
      readonly kind: typeof EDITX_DOCUMENT_KIND;
      readonly metadata: DocumentMetadata;
    }
  | {
      readonly kind: typeof EDITX_TEMPLATE_KIND;
      readonly metadata: TemplateMetadata;
    };

export interface EditxDocumentSceneV1 {
  /**
   * The authored root scene block.
   *
   * Null is allowed for an empty engine/document. It is not runtime navigation.
   */
  readonly rootSceneId: number | null;

  /** Complete persisted block state, including authored visibility. */
  readonly blocks: readonly ReadonlyBlockData[];
}

export interface EditxDocumentV1 {
  readonly kind: typeof EDITX_DOCUMENT_KIND;
  readonly schemaVersion: typeof EDITX_DOCUMENT_SCHEMA_VERSION;

  /**
   * Stable, opaque identity for this logical document.
   * Consumers must not depend on its generated format.
   */
  readonly id: string;

  /** JSON-only host/document metadata. */
  readonly metadata: DocumentMetadata;

  readonly scene: EditxDocumentSceneV1;
}

export type EditxDocument = EditxDocumentV1;

export interface EditxTemplateV1 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 1;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV2 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 2;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV3 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 3;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV4 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 4;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly inlineTextBindings: readonly TemplateInlineTextBinding[];
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV5 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 5;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly inlineTextBindings: readonly TemplateInlineTextBinding[];
  readonly propertyBindings: readonly TemplatePropertyBinding[];
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV6 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 6;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly inlineTextBindings: readonly TemplateInlineTextBinding[];
  readonly propertyBindings: readonly TemplatePropertyBinding[];
  readonly imageBindings: readonly TemplateImageBinding[];
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV7 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 7;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly inlineTextBindings: readonly TemplateInlineTextBinding[];
  readonly propertyBindings: readonly TemplatePropertyBinding[];
  readonly imageBindings: readonly TemplateImageBinding[];
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV8 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: 8;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly inlineTextBindings: readonly TemplateInlineTextBinding[];
  readonly propertyBindings: readonly TemplatePropertyBinding[];
  readonly imageBindings: readonly TemplateImageBinding[];
  readonly scene: EditxDocumentSceneV1;
}

export interface EditxTemplateV9 {
  readonly kind: typeof EDITX_TEMPLATE_KIND;
  readonly schemaVersion: typeof EDITX_TEMPLATE_SCHEMA_VERSION;
  readonly id: string;
  readonly metadata: TemplateMetadata;
  readonly variables: readonly TemplateVariable[];
  readonly bindings: readonly TemplateBinding[];
  readonly inlineTextBindings: readonly TemplateInlineTextBinding[];
  readonly propertyBindings: readonly TemplatePropertyBinding[];
  readonly imageBindings: readonly TemplateImageBinding[];
  readonly imagePlaceholders: readonly ImagePlaceholder[];
  readonly scene: EditxDocumentSceneV1;
}

export type EditxTemplate = EditxTemplateV9;
export type EditxNativeDocument =
  | EditxDocumentV1
  | EditxTemplateV1
  | EditxTemplateV2
  | EditxTemplateV3
  | EditxTemplateV4
  | EditxTemplateV5
  | EditxTemplateV6
  | EditxTemplateV7
  | EditxTemplateV8
  | EditxTemplateV9;
