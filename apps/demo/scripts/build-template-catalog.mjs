import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error("Pass a catalog version in YYYY.M.N format.");
}
const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.resolve(root, "../../dist/template-catalog", version);
const assets = path.join(root, "src", "assets");

function readAsset(url) {
  return readFile(path.join(assets, path.posix.basename(url)));
}

async function fetchPhoto(url, { signal }) {
  const type = path.posix.extname(url) === ".webp" ? "image/webp" : "image/jpeg";
  return new Response(await readAsset(url), { headers: { "content-type": type } });
}

const vite = await createServer({
  root,
  configFile: false,
  resolve: { alias: { "@editx/engine": path.resolve(root, "../../packages/engine/src") } },
  server: { middlewareMode: true, watch: null, ws: false },
});

try {
  const { buildSampleTemplate, sampleTemplateCategories, sampleTemplates } =
    await vite.ssrLoadModule("/src/components/playground-template-catalog.ts");
  await mkdir(path.join(output, "documents"), { recursive: true });
  await mkdir(path.join(output, "thumbnails"), { recursive: true });
  const { signal } = new AbortController();
  const templates = [];
  for (const { id, label, categoryId, thumbnail } of sampleTemplates) {
    const svgPrefix = "data:image/svg+xml,";
    const isSvg = thumbnail.url.startsWith(svgPrefix);
    const extension = isSvg ? "svg" : "webp";
    const preview = isSvg
      ? decodeURIComponent(thumbnail.url.slice(svgPrefix.length))
      : await readAsset(thumbnail.url);
    const document = await buildSampleTemplate(id, signal, fetchPhoto);
    await writeFile(path.join(output, "thumbnails", `${id}.${extension}`), preview);
    await writeFile(path.join(output, "documents", `${id}.json`), document);
    templates.push({
      id,
      label,
      categoryId,
      thumbnail: { extension, width: thumbnail.width, height: thumbnail.height },
    });
  }
  await writeFile(
    path.join(output, "manifest.json"),
    `${JSON.stringify({ schemaVersion: 1, version, categories: sampleTemplateCategories, templates }, null, 2)}\n`,
  );
  process.stdout.write(`Exported ${templates.length} templates to ${output}\n`);
} finally {
  await vite.close();
}
