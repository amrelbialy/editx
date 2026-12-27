import {
  createEditxArchive,
  createPortableArchive,
  type EditxArchiveInfo,
  readEditxArchive,
  type SaveEditxArchiveOptions,
  type SavePortableArchiveOptions,
  type SavePortableArchiveResult,
} from "./archive";
import { archiveInfo } from "./archive/document-archive";
import { SetDocumentPropertiesCommand } from "./controller/commands";
import type { DocumentChangedCallback } from "./document-change";
import { getDocumentChanges } from "./document-change-tracker";
import { cloneDocumentMetadata, cloneDocumentProperties } from "./document-json";
import type { DocumentResourceBundle } from "./document-resources";
import { loadDocumentFromString, saveDocumentToString } from "./document-serialization";
import { getDocumentRootSceneId, getDocumentState } from "./document-state";
import type { DocumentMetadata, DocumentProperties } from "./document-types";
import { EDITX_DOCUMENT_KIND } from "./document-types";
import { exportDocumentPreview } from "./editx-engine-export";
import type { EngineCore } from "./engine-core";
import { imageAssetKey } from "./image-asset-key";

export type {
  DocumentChangedCallback,
  DocumentChangedEvent,
  DocumentChangeOrigin,
} from "./document-change";
export type * from "./document-types";
export {
  EDITX_DOCUMENT_KIND,
  EDITX_DOCUMENT_SCHEMA_VERSION,
  EDITX_TEMPLATE_KIND,
  EDITX_TEMPLATE_SCHEMA_VERSION,
} from "./document-types";
export {
  DocumentValidationError,
  type DocumentValidationIssue,
  type DocumentValidationIssueCode,
} from "./document-validation-error";

export class DocumentAPI {
  #engine: EngineCore;

  constructor(engine: EngineCore) {
    this.#engine = engine;
  }

  /** Subscribe to settled persisted changes, independently of history recording or rendering. */
  onChanged(callback: DocumentChangedCallback): () => void {
    return getDocumentChanges(this.#engine).subscribe(callback);
  }

  /** Identity of the current logical document. */
  getId(): string {
    return getDocumentState(this.#engine).id;
  }

  /** Authored root scene, distinct from active-scene navigation. */
  getRootSceneId(): number | null {
    return getDocumentRootSceneId(this.#engine);
  }

  /** Deeply immutable document metadata snapshot. */
  getMetadata(): DocumentMetadata {
    return cloneDocumentMetadata(getDocumentState(this.#engine).properties.metadata);
  }

  /** Deeply immutable document/template kind and complete metadata snapshot. */
  getProperties(): DocumentProperties {
    return cloneDocumentProperties(getDocumentState(this.#engine).properties);
  }

  /** Replace document/template kind and metadata in one undoable document-state command. */
  setProperties(properties: DocumentProperties): void {
    const validated = cloneDocumentProperties(properties);
    if (
      validated.kind === EDITX_DOCUMENT_KIND &&
      (getDocumentState(this.#engine).variables.length > 0 ||
        getDocumentState(this.#engine).bindings.length > 0 ||
        getDocumentState(this.#engine).inlineTextBindings.length > 0)
    ) {
      throw new TypeError(
        "Remove all template variables and bindings before converting to a document",
      );
    }
    this.#engine.exec(new SetDocumentPropertiesCommand(this.#engine, validated));
  }

  /** Serialize the authoritative v1 `.editx.json` representation. */
  saveToString(): string {
    return saveDocumentToString(this.#engine);
  }

  saveToArchive(options?: SaveEditxArchiveOptions): Uint8Array {
    return createEditxArchive({
      documentJson: this.saveToString(),
      ...(options?.preview !== undefined ? { preview: options.preview } : {}),
    });
  }

  /**
   * Capture the authored JSON synchronously, then resolve permitted resources into archive v2.
   * Strict mode is the default; use `allow-partial` to receive an explicit missing-resource report.
   */
  saveToPortableArchive(options?: SavePortableArchiveOptions): Promise<SavePortableArchiveResult> {
    const documentJson = this.saveToString();
    return createPortableArchive(this.#engine, documentJson, options);
  }

  /**
   * Load an EditxNativeDocument envelope or a legacy raw scene v1/v2 payload.
   *
   * Schema errors reject with DocumentValidationError before any live mutation.
   * Later renderer/setup failures do not imply rollback.
   */
  async loadFromString(json: string): Promise<void> {
    return loadDocumentFromString(this.#engine, json);
  }

  async loadFromArchive(bytes: Uint8Array): Promise<EditxArchiveInfo> {
    const result = readEditxArchive(bytes);
    let resources: DocumentResourceBundle | undefined;
    if ("resources" in result) {
      resources = {
        images: result.resources.images.map((resource) => ({
          key: imageAssetKey(resource),
          bytes: result.embedded.get(resource.member)!,
          mimeType: resource.mimeType,
        })),
        fonts: result.resources.fonts.map((resource) => ({
          reference: resource,
          bytes: result.embedded.get(resource.member)!,
          family: resource.family,
          weight: resource.weight,
          style: resource.style,
        })),
      };
    }
    await loadDocumentFromString(this.#engine, result.documentJson, resources);
    return archiveInfo(result);
  }

  async exportPreview(): Promise<Blob | null> {
    return exportDocumentPreview(this.#engine);
  }
}
