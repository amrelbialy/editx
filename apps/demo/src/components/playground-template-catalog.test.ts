import { readFile } from "node:fs/promises";
import { EDITX_TEMPLATE_KIND, EditxEngine } from "@editx/engine";
import { expect, it, vi } from "vitest";
import { playgroundTemplateCatalog as catalog } from "./playground-template-catalog";

it("lists sample categories and supports search and cursor pagination", async () => {
  const { signal } = new AbortController();
  const { items: categories } = await catalog.listCategories({ signal });
  expect(categories.map(({ label }) => label)).toEqual([
    "Social posts",
    "Editorial & promos",
    "Photo templates",
    "Collections",
  ]);

  const categoryId = "social-posts";
  const first = await catalog.listTemplates({ categoryId, limit: 2, signal });
  expect(first.items.map(({ label }) => label)).toEqual(["Slow Mornings", "Open Studio"]);
  const second = await catalog.listTemplates({
    categoryId,
    cursor: first.nextCursor,
    limit: 2,
    signal,
  });
  expect(second.items.map(({ label }) => label)).toEqual(["Weekend Reset"]);
  expect(second.nextCursor).toBeUndefined();
  const search = await catalog.listTemplates({ query: "STUDIO", signal });
  expect(search.items.map(({ label }) => label)).toEqual(["Open Studio"]);
});

it("keeps all page artwork visible on the collection preview", async () => {
  const { signal } = new AbortController();
  const { items } = await catalog.listTemplates({ categoryId: "collections", signal });
  const thumbnail = items[0]?.thumbnail.url;
  expect(thumbnail).toBeDefined();
  const svg = decodeURIComponent(thumbnail?.split(",")[1] ?? "");
  expect(svg).toContain('preserveAspectRatio="xMidYMid meet"');
  expect(svg).not.toContain('preserveAspectRatio="xMidYMid slice"');
});

it.each([
  ["city-layers", "City Layers", 1080, 1080, "Layers", ["City Layers"], "jpg"],
  [
    "postcard-algarve",
    "Postcard from Algarve",
    1200,
    800,
    "Algarve",
    ["Postcard from Algarve", "Postcard back"],
    "jpg",
  ],
  ["bright-path", "Bright Path Workshop", 1080, 1350, "build", ["Bright Path Workshop"], "webp"],
] as const)("reopens %s with its embedded, replaceable photograph", async (templateId, name, width, height, headline, expectedPages, extension) => {
  const { signal } = new AbortController();
  const { items } = await catalog.listTemplates({
    categoryId: "photo-templates",
    query: name,
    signal,
  });
  expect(items.map(({ id }) => id)).toEqual([templateId]);
  const type = extension === "jpg" ? "image/jpeg" : "image/webp";
  const photo = await readFile(new URL(`../assets/${templateId}.${extension}`, import.meta.url));
  const fetchPhoto = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(new Uint8Array(photo), { headers: { "content-type": type } }));
  const engine = new EditxEngine();
  try {
    const document = await catalog.getDocument({ templateId, signal });
    if (document.type !== "json") throw new Error("Expected a native JSON sample.");
    await engine.document.loadFromString(document.json);
    const pages = engine.scene.getPages();
    expect(pages.map((page) => engine.scene.getPageProperties(page).name)).toEqual(expectedPages);
    const [cover] = pages;
    expect(engine.scene.getPageProperties(cover)).toMatchObject({ width, height });
    const layers = engine.block.getChildren(cover);
    const headlines = layers
      .filter((layer) => engine.block.getType(layer) === "text")
      .map((layer) => engine.block.getTextContent(layer));
    expect(headlines).toContain(headline);
    const image = layers.find((id) => engine.block.getType(id) === "image");
    if (image === undefined) throw new Error("Expected a dedicated photo layer.");
    expect(fetchPhoto).toHaveBeenCalledWith(expect.stringContaining(`${templateId}.${extension}`), {
      signal,
    });
    expect(engine.block.getImageSource(image)).toEqual({
      type: "url",
      url: `data:${type};base64,${photo.toString("base64")}`,
    });
    expect(engine.block.getEffectiveCapabilities(image).contentReplaceable).toBe(true);
  } finally {
    fetchPhoto.mockRestore();
    engine.dispose();
  }
});

it("rejects a non-photo response rather than opening a broken template", async () => {
  const { signal } = new AbortController();
  const fetchPhoto = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(
      new Response("<!doctype html>", { headers: { "content-type": "text/html" } }),
    );
  try {
    await expect(catalog.getDocument({ templateId: "city-layers", signal })).rejects.toThrow(
      "Expected a JPEG template photo.",
    );
  } finally {
    fetchPhoto.mockRestore();
  }
});

it.each([
  ["form-and-fold", "Form & Fold", 1080, "Form &\nFold"],
  ["citrus-drop", "Citrus Drop", 1920, "30%\nOFF"],
  ["night-market", "Night Market", 1350, "Night\nMarket"],
] as const)("opens the %s sample at its intended size with editable artwork", async (templateId, name, height, headline) => {
  const { signal } = new AbortController();
  const { items } = await catalog.listTemplates({
    categoryId: "editorial-promos",
    query: name,
    signal,
  });
  expect(items.map(({ id }) => id)).toEqual([templateId]);
  const document = await catalog.getDocument({ templateId, signal });
  if (document.type !== "json") throw new Error("Expected a native JSON sample.");

  const engine = new EditxEngine();
  try {
    await engine.document.loadFromString(document.json);
    const pages = engine.scene.getPages();
    expect(pages).toHaveLength(1);
    const [page] = pages;
    expect(engine.scene.getPageProperties(page)).toMatchObject({ name, width: 1080, height });
    const children = engine.block.getChildren(page);
    const text = children
      .filter((id) => engine.block.getType(id) === "text")
      .map((id) => engine.block.getTextContent(id));
    expect(text).toContain(headline);
    const artwork = children
      .filter((id) => engine.block.getType(id) === "group")
      .flatMap((id) => engine.block.getChildren(id))
      .map((id) => engine.block.getType(id));
    expect(artwork).toContain("graphic");
  } finally {
    engine.dispose();
  }
});

it.each([
  ["open-studio", ["Open Studio"]],
  ["social-post-collection", ["Slow Mornings", "Open Studio", "Weekend Reset"]],
] as const)("opens %s as an editable native template", async (templateId, expectedPages) => {
  const { signal } = new AbortController();
  const document = await catalog.getDocument({ templateId, signal });
  const engine = new EditxEngine();
  try {
    if (document.type === "json") await engine.document.loadFromString(document.json);
    else await engine.document.loadFromArchive(document.bytes);

    const pages = engine.scene.getPages();
    expect(engine.document.getProperties().kind).toBe(EDITX_TEMPLATE_KIND);
    expect(pages.map((id) => engine.scene.getPageProperties(id).name)).toEqual(expectedPages);
    expect(engine.scene.getCurrentPage()).toBe(pages[0]);
    for (const page of pages) {
      const layers = engine.block.getChildren(page).map((id) => engine.block.getType(id));
      expect(layers).toContain("text");
      expect(layers).toContain("graphic");
    }
  } finally {
    engine.dispose();
  }
});
