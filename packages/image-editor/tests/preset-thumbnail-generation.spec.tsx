import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/experimental-ct-react";
import { defaultConfig } from "../src/config/default-config";
import type { PresetGroup, ShapePreset, TextPreset } from "../src/config/preset.types";
import {
  parsePresetCatalog,
  PRESET_CATALOG_SCHEMA_VERSION,
  type PresetCatalogDocument,
} from "../src/config/preset-catalog-schema";
import { DEFAULT_SHAPE_PRESET_GROUPS, DEFAULT_TEXT_PRESET_GROUPS } from "../src/config/presets";
import { getPresetThumbnailManifestKey } from "../src/services/preset-thumbnail-spec";
import {
  PresetThumbnailGenerator,
  type GeneratedPresetThumbnail,
} from "./preset-thumbnail-generator.component";

const mode = process.env.EDITX_THUMBNAIL_MODE;
const packageRoot = path.resolve(__dirname, "..");
const catalogVersion = process.env.EDITX_CATALOG_VERSION;
const catalogDirectory = catalogVersion
  ? path.resolve(packageRoot, "../../dist/preset-catalog", catalogVersion)
  : "";

test.skip(!mode, "Run through pnpm build:catalog or pnpm check:catalog");
test.setTimeout(240_000);

test("generates canonical built-in preset thumbnails", async ({ mount, page }) => {
  const component = await mount(<PresetThumbnailGenerator />);
  await expect(component).toHaveAttribute("data-status", /done|failed/, { timeout: 220_000 });
  const error = await page.evaluate(() => window.__presetThumbnailGenerationError);
  expect(error).toBeUndefined();
  const results = await page.evaluate(() => window.__generatedPresetThumbnails);
  expect(results?.length).toBeGreaterThan(0);
  const output = normalizeResults(results ?? []);

  if (mode === "catalog") writeCatalog(output);
  else if (mode === "catalog-check") expectCatalog(output);
  else throw new Error(`Unknown EDITX_THUMBNAIL_MODE: ${mode}`);
});

function normalizeResults(results: GeneratedPresetThumbnail[]): GeneratedPresetThumbnail[] {
  const byKey = new Map<string, GeneratedPresetThumbnail>();
  for (const result of results) {
    const previous = byKey.get(result.key);
    if (previous && previous.dataUrl !== result.dataUrl) {
      throw new Error(`Conflicting built-in thumbnail key: ${result.key}`);
    }
    byKey.set(result.key, result);
  }
  return [...byKey.values()].sort((left, right) => left.key.localeCompare(right.key));
}

function writeCatalog(results: GeneratedPresetThumbnail[]): void {
  const output = createCatalog(results);
  if (fs.existsSync(path.join(catalogDirectory, "manifest.json"))) {
    expectCatalog(results);
    return;
  }
  fs.mkdirSync(path.join(catalogDirectory, "assets"), { recursive: true });
  for (const result of results) {
    fs.writeFileSync(
      path.join(catalogDirectory, "assets", result.filename),
      decodeDataUrl(result.dataUrl),
    );
  }
  fs.writeFileSync(path.join(catalogDirectory, "manifest.json"), output, { flag: "wx" });
}

function expectCatalog(results: GeneratedPresetThumbnail[]): void {
  expect(fs.readFileSync(path.join(catalogDirectory, "manifest.json"), "utf8")).toBe(
    createCatalog(results),
  );
  expect(fs.readdirSync(path.join(catalogDirectory, "assets")).sort()).toEqual(
    results.map(({ filename }) => filename).sort(),
  );
  for (const result of results) {
    expect(fs.readFileSync(path.join(catalogDirectory, "assets", result.filename))).toEqual(
      decodeDataUrl(result.dataUrl),
    );
  }
}

function createCatalog(results: GeneratedPresetThumbnail[]): string {
  if (!catalogVersion) throw new Error("EDITX_CATALOG_VERSION is required");
  const filenames = new Map(results.map(({ key, filename }) => [key, filename]));
  const withThumbnails = <T extends TextPreset | ShapePreset>(groups: PresetGroup<T>[]) =>
    groups.map(({ presets, ...group }) => ({
      ...group,
      presets: presets.map(({ preview: _preview, ...preset }) => {
        const key = getPresetThumbnailManifestKey(preset, defaultConfig);
        const filename = filenames.get(key);
        if (!filename) throw new Error(`Missing catalog thumbnail: ${key}`);
        return { ...preset, thumbnailUrl: `assets/${filename}` };
      }),
    }));
  const document: PresetCatalogDocument = {
    schemaVersion: PRESET_CATALOG_SCHEMA_VERSION,
    version: catalogVersion,
    text: { groups: withThumbnails(DEFAULT_TEXT_PRESET_GROUPS) },
    shapes: { groups: withThumbnails(DEFAULT_SHAPE_PRESET_GROUPS) },
  };
  const json = JSON.stringify(document, null, 2);
  parsePresetCatalog(
    JSON.parse(json),
    catalogVersion,
    `https://catalog.example.com/${catalogVersion}/manifest.json`,
  );
  return `${json}\n`;
}

function decodeDataUrl(dataUrl: string): Buffer {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
}