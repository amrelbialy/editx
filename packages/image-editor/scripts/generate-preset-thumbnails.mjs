import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const check = args.includes("--check");
const [version, ...extra] = args.filter((arg) => arg !== "--check");
if (
  !version ||
  extra.length > 0 ||
  !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(version) ||
  version.toLowerCase() === "latest"
) {
  throw new Error("Catalog builds require an explicit version, e.g. build:catalog 2026.12.1");
}
const mode = check ? "catalog-check" : "catalog";
const playwright = createRequire(import.meta.url).resolve("@playwright/test/cli");

const result = spawnSync(
  process.execPath,
  [
    playwright,
    "test",
    "tests/preset-thumbnail-generation.spec.tsx",
    "-c",
    "playwright-ct.config.js",
    "--project=chromium",
    "--workers=1",
    "--reporter=line",
  ],
  {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, EDITX_THUMBNAIL_MODE: mode, EDITX_CATALOG_VERSION: version },
    stdio: "inherit",
  },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;