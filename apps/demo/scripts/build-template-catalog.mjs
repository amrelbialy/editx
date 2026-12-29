import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error("Pass a catalog version in YYYY.M.N format.");
}
const root = fileURLToPath(new URL("../", import.meta.url));
const source = path.join(root, "catalog", "templates");
const output = path.resolve(root, "../../dist/template-catalog", version);
const sourceCatalog = JSON.parse(await readFile(path.join(source, "catalog.json"), "utf8"));
if (sourceCatalog.schemaVersion !== 1 || !Array.isArray(sourceCatalog.categories)) {
  throw new Error("Invalid source catalog schema.");
}

const vite = await createServer({
  root,
  configFile: false,
  resolve: {
    alias: { "@editx/engine": path.resolve(root, "../../packages/engine/src") },
  },
  server: { middlewareMode: true, watch: null, ws: false },
});

try {
  const { readEditxTemplateMetadata } = await vite.ssrLoadModule(
    "/src/components/editx-template-archive.ts",
  );
  await mkdir(path.join(output, "documents"), { recursive: true });
  await mkdir(path.join(output, "thumbnails"), { recursive: true });
  const categoryIds = new Set(sourceCatalog.categories.map(({ id }) => id));
  const templateIds = new Set();
  const templates = [];

  for (const entry of sourceCatalog.templates) {
    const { id, categoryId, thumbnail } = entry;
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
      templateIds.has(id) ||
      !categoryIds.has(categoryId) ||
      !thumbnail ||
      !["svg", "webp"].includes(thumbnail.extension) ||
      !Number.isSafeInteger(thumbnail.width) ||
      !Number.isSafeInteger(thumbnail.height) ||
      thumbnail.width <= 0 ||
      thumbnail.height <= 0
    ) {
      throw new Error(`Invalid source catalog entry "${id}".`);
    }
    templateIds.add(id);

    const [archiveBytes, thumbnailBytes] = await Promise.all([
      readFile(path.join(source, "documents", `${id}.editx`)),
      readFile(path.join(source, "thumbnails", `${id}.${thumbnail.extension}`)),
    ]);
    const metadata = readEditxTemplateMetadata(new Uint8Array(archiveBytes));
    await Promise.all([
      writeFile(path.join(output, "documents", `${id}.editx`), archiveBytes),
      writeFile(
        path.join(output, "thumbnails", `${id}.${thumbnail.extension}`),
        thumbnailBytes,
      ),
    ]);
    templates.push({
      id,
      categoryId,
      label: metadata.name,
      description: metadata.description,
      tags: metadata.tags,
      thumbnail,
    });
  }

  await writeFile(
    path.join(output, "manifest.json"),
    `${JSON.stringify(
      { schemaVersion: 1, version, categories: sourceCatalog.categories, templates },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(`Exported ${templates.length} Editx templates to ${output}\n`);
} finally {
  await vite.close();
}
