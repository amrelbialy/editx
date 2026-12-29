import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { readEditxTemplateMetadata } from "./editx-template-archive";

const source = JSON.parse(
  await readFile(new URL("../../catalog/templates/catalog.json", import.meta.url), "utf8"),
) as {
  templates: { id: string; categoryId: string; thumbnail: { extension: string } }[];
};

describe("source Editx template archives", () => {
  it.each(source.templates)("$id supplies catalog metadata from its archive", async (entry) => {
    const bytes = new Uint8Array(
      await readFile(
        new URL(`../../catalog/templates/documents/${entry.id}.editx`, import.meta.url),
      ),
    );
    const metadata = readEditxTemplateMetadata(bytes);
    expect(metadata.name.trim()).not.toBe("");
    expect(typeof metadata.description).toBe("string");
    expect(metadata.tags.every((tag) => typeof tag === "string")).toBe(true);
    expect(entry.categoryId).not.toBe("");
    expect(entry.thumbnail.extension).toMatch(/^(svg|webp)$/);
  });
});
