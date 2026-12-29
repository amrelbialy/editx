import type {
  TemplateCatalogCategory,
  TemplateCatalogItem,
  TemplateCatalogProvider,
} from "@editx/template-editor";

interface Manifest {
  categories: TemplateCatalogCategory[];
  templates: (TemplateCatalogItem & { categoryId: string; documentUrl: string })[];
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Expected an object in the template catalog.");
  }
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Expected a non-empty string in the template catalog.");
  }
  return value;
}

function dimension(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw new Error("Invalid template thumbnail dimensions.");
  }
  return value;
}

function parseManifest(value: unknown, url: URL, version: string): Manifest {
  const raw = record(value);
  if (
    raw.schemaVersion !== 1 ||
    raw.version !== version ||
    !Array.isArray(raw.categories) ||
    !Array.isArray(raw.templates)
  ) {
    throw new Error(`Invalid template catalog manifest for version "${version}".`);
  }

  const categoryIds = new Set<string>();
  const categories = raw.categories.map((entry: unknown) => {
    const category = record(entry);
    const id = text(category.id);
    if (categoryIds.has(id)) throw new Error(`Duplicate template category "${id}".`);
    categoryIds.add(id);
    return { id, label: text(category.label) };
  });

  const templateIds = new Set<string>();
  const templates = raw.templates.map((entry: unknown) => {
    const template = record(entry);
    const id = text(template.id);
    const categoryId = text(template.categoryId);
    const thumbnail = record(template.thumbnail);
    const extension = thumbnail.extension;
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
      templateIds.has(id) ||
      !categoryIds.has(categoryId) ||
      (extension !== "svg" && extension !== "webp")
    ) {
      throw new Error(`Invalid or duplicate template catalog entry "${id}".`);
    }
    templateIds.add(id);
    return {
      id,
      categoryId,
      label: text(template.label),
      thumbnail: {
        url: new URL(`thumbnails/${id}.${extension}`, url).href,
        width: dimension(thumbnail.width),
        height: dimension(thumbnail.height),
      },
      documentUrl: new URL(`documents/${id}.editx`, url).href,
    };
  });
  return { categories, templates };
}

export function createHostedTemplateCatalog(
  manifestUrl: URL,
  version: string,
): TemplateCatalogProvider {
  let manifest: Promise<Manifest> | undefined;

  async function readManifest(signal: AbortSignal): Promise<Manifest> {
    signal.throwIfAborted();
    // Share the small manifest across browse requests, which cancel independently.
    manifest ??= fetch(manifestUrl)
      .then(async (response) => {
        if (!response.ok)
          throw new Error(`Could not load template catalog (HTTP ${response.status}).`);
        return parseManifest(await response.json(), manifestUrl, version);
      })
      .catch((error: unknown) => {
        manifest = undefined;
        throw error;
      });
    const result = await manifest;
    signal.throwIfAborted();
    return result;
  }

  return {
    async listCategories({ signal }) {
      return { items: (await readManifest(signal)).categories };
    },
    async listTemplates({ query, categoryId, cursor, limit, signal }) {
      const { templates } = await readManifest(signal);
      const search = query?.trim().toLowerCase();
      const matching = templates.filter(
        (item) =>
          (!categoryId || item.categoryId === categoryId) &&
          (!search || item.label.toLowerCase().includes(search)),
      );
      const start = cursor === undefined ? 0 : Number(cursor);
      if (!Number.isSafeInteger(start) || start < 0) throw new Error("Invalid template cursor.");
      const end = start + (limit ?? matching.length);
      return {
        items: matching
          .slice(start, end)
          .map(({ id, label, thumbnail }) => ({ id, label, thumbnail })),
        nextCursor: end < matching.length ? String(end) : undefined,
      };
    },
    async getDocument({ templateId, signal }) {
      const { templates } = await readManifest(signal);
      const item = templates.find(({ id }) => id === templateId);
      if (!item) throw new Error(`Unknown hosted template "${templateId}".`);
      const response = await fetch(item.documentUrl, { signal });
      if (!response.ok)
        throw new Error(`Could not load template "${templateId}" (HTTP ${response.status}).`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      signal.throwIfAborted();
      return { type: "archive", bytes };
    },
  };
}
