import { mkdir, readFile, writeFile } from "node:fs/promises";

const api = "https://api.fontsource.org/v1";
const cdn = "https://cdn.jsdelivr.net/fontsource/fonts";
const familyCount = 300;
const supportedLicenses = new Set(["OFL-1.1", "Apache-2.0", "UFL-1.0"]);
const legacy = JSON.parse(await readFile(new URL("./1/manifest.json", import.meta.url), "utf8"));

async function fetchJson(url) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (response.ok) return response.json();
    if (attempt === 3 || (response.status !== 429 && response.status < 500)) {
      throw new Error(`${url}: HTTP ${response.status}`);
    }
    await response.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
}

const [fonts, stats] = await Promise.all([
  fetchJson(`${api}/fonts?subsets=latin`),
  fetchJson(`${api}/stats`),
]);
const legacyIds = new Set(legacy.typefaces.map(({ id }) => id));
const popularity = (id) => stats[id]?.total?.jsDelivrHitsTotal ?? 0;
const candidates = fonts
  .filter(({ id, type, license }) => type === "google" && supportedLicenses.has(license) && !legacyIds.has(id))
  .sort((a, b) => popularity(b.id) - popularity(a.id) || a.id.localeCompare(b.id, "en"));

async function collect({ id, family, license, subsets }) {
  const metadata = await fetchJson(`${api}/fonts/${id}`);
  const packageVersion = metadata.packages?.static;
  if (!/^6\.\d+\.\d+$/.test(packageVersion)) return undefined;
  const variants = [];
  for (const [weight, styles] of Object.entries(metadata.variants ?? {})) {
    for (const style of ["normal", "italic"]) {
      const variant = `${weight}-${style}`;
      const expected = `${cdn}/${id}@${packageVersion}/latin-${variant}.woff2`;
      if (/^[1-9]00$/.test(weight) && styles[style]?.latin?.url?.woff2 === expected) {
        variants.push(variant);
      }
    }
  }
  if (variants.length) return { id, family, packageVersion, license, subsets, variants };
}

const typefaces = legacy.typefaces.map((entry) => {
  const metadata = fonts.find(({ id }) => id === entry.id);
  if (!metadata) throw new Error(`Missing metadata for existing family "${entry.id}".`);
  return { ...entry, packageVersion: "5.3.0", license: metadata.license, subsets: ["latin"] };
});
for (let start = 0; typefaces.length < familyCount && start < candidates.length; start += 12) {
  const batch = await Promise.all(candidates.slice(start, start + 12).map(collect));
  for (const entry of batch) {
    if (entry && typefaces.length < familyCount) typefaces.push(entry);
  }
}
if (typefaces.length !== familyCount) throw new Error(`Only found ${typefaces.length} families.`);

typefaces.sort((a, b) => a.family.localeCompare(b.family, "en") || a.id.localeCompare(b.id, "en"));
const directory = new URL("./2/", import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL("manifest.json", directory), `${JSON.stringify({ version: "2", typefaces }, null, 2)}\n`);
