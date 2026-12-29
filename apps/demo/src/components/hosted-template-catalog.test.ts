import { afterEach, expect, it, vi } from "vitest";
import { createHostedTemplateCatalog } from "./hosted-template-catalog";

const version = "2026.12.1";
const base = `https://example.com/templates/${version}/`;
const manifestUrl = new URL("manifest.json", base);
const signal = new AbortController().signal;
const manifest = {
  schemaVersion: 1,
  version,
  categories: [{ id: "social", label: "Social posts" }],
  templates: [
    {
      id: "market",
      label: "Night Market",
      categoryId: "social",
      thumbnail: { extension: "svg", width: 320, height: 240 },
    },
    {
      id: "studio",
      label: "Open Studio",
      categoryId: "social",
      thumbnail: { extension: "webp", width: 480, height: 360 },
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

it("shares one manifest across browse requests and fetches a document only on selection", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(manifest));
  vi.stubGlobal("fetch", fetch);
  const catalog = createHostedTemplateCatalog(manifestUrl, version);
  const [categories, first] = await Promise.all([
    catalog.listCategories({ signal }),
    catalog.listTemplates({ categoryId: "social", limit: 1, signal }),
  ]);
  expect(categories.items).toEqual(manifest.categories);
  expect(first).toEqual({
    items: [
      {
        id: "market",
        label: "Night Market",
        thumbnail: { url: `${base}thumbnails/market.svg`, width: 320, height: 240 },
      },
    ],
    nextCursor: "1",
  });
  const second = await catalog.listTemplates({ cursor: first.nextCursor, signal });
  expect(second.items.map(({ id }) => id)).toEqual(["studio"]);
  const search = await catalog.listTemplates({ query: " MARKET ", signal });
  expect(search.items).toEqual(first.items);
  expect(fetch.mock.calls).toEqual([[manifestUrl]]);

  const archive = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
  fetch.mockResolvedValueOnce(new Response(archive));
  await expect(catalog.getDocument({ templateId: "studio", signal })).resolves.toEqual({
    type: "archive",
    bytes: archive,
  });
  expect(fetch).toHaveBeenLastCalledWith(`${base}documents/studio.editx`, { signal });
});

it("rejects a mismatched manifest and retries rather than caching the failure", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ...manifest, version: "wrong" }))
    .mockResolvedValueOnce(Response.json(manifest));
  vi.stubGlobal("fetch", fetch);
  const catalog = createHostedTemplateCatalog(manifestUrl, version);
  await expect(catalog.listCategories({ signal })).rejects.toThrow("Invalid template catalog");
  await expect(catalog.listCategories({ signal })).resolves.toEqual({ items: manifest.categories });
});

it("does not return stale results when a browse request is canceled", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(manifest));
  vi.stubGlobal("fetch", fetch);
  const catalog = createHostedTemplateCatalog(manifestUrl, version);
  const controller = new AbortController();
  const stale = catalog.listTemplates({ signal: controller.signal });
  controller.abort();
  await expect(stale).rejects.toMatchObject({ name: "AbortError" });
  await expect(catalog.listCategories({ signal })).resolves.toEqual({ items: manifest.categories });
  expect(fetch).toHaveBeenCalledTimes(1);
});
