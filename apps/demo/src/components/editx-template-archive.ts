import { readEditxArchive } from "@editx/engine";

export interface EditxTemplateMetadata {
  name: string;
  description: string;
  tags: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function readEditxTemplateMetadata(bytes: Uint8Array): EditxTemplateMetadata {
  const archive = readEditxArchive(bytes);
  const document: unknown = JSON.parse(archive.documentJson);
  if (!isRecord(document) || document.kind !== "editx-template" || !isRecord(document.metadata)) {
    throw new Error("Catalog archives must contain an Editx template document.");
  }

  const { name, description, tags } = document.metadata;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof description !== "string" ||
    !Array.isArray(tags) ||
    !tags.every((tag) => typeof tag === "string")
  ) {
    throw new Error("Template archive metadata must include a name, description, and string tags.");
  }
  return { name, description, tags };
}
