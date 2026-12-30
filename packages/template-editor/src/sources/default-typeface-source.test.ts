import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { defaultTypefaceSource } from "./default-typeface-source";

afterEach(() => vi.unstubAllGlobals());

it("pages through 300 unique families, searches past the first page, and resolves pinned files", async () => {
  const manifest = readFileSync(
    resolve(process.cwd(), "catalogs", "typefaces", "2", "manifest.json"),
    "utf8",
  );
  const fetch = vi.fn().mockResolvedValue(new Response(manifest));
  vi.stubGlobal("fetch", fetch);
  const source = defaultTypefaceSource;
  const signal = new AbortController().signal;
  const first = await source.list({ signal });
  expect(first.items).toHaveLength(40);
  const ids = first.items.map(({ id }) => id);
  let cursor = first.nextCursor;
  while (cursor) {
    const next = await source.list({ cursor, signal });
    ids.push(...next.items.map(({ id }) => id));
    cursor = next.nextCursor;
  }
  expect(ids).toHaveLength(300);
  expect(new Set(ids).size).toBe(300);

  expect(first.items.some(({ id }) => id === "poppins")).toBe(false);
  const search = await source.list({ query: " Poppins ", signal });
  const poppins = search.items.find(({ id }) => id === "poppins");
  expect(poppins?.faces).toContainEqual({ id: "600-italic", weight: "600", style: "italic" });
  await expect(
    source.resolve({ sourceId: source.id, typefaceId: "poppins", faceId: "600-italic" }, signal),
  ).resolves.toEqual({
    url: expect.stringMatching(
      /^https:\/\/cdn\.jsdelivr\.net\/fontsource\/fonts\/poppins@6\.\d+\.\d+\/latin-600-italic\.woff2$/,
    ),
  });
  await expect(
    source.resolve({ sourceId: source.id, typefaceId: "inter", faceId: "700-italic" }, signal),
  ).resolves.toEqual({
    url: "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.3.0/files/inter-latin-700-italic.woff2",
  });
  expect(fetch).toHaveBeenCalledOnce();
});
