import { readFileSync } from "node:fs";
import { isAbsolute, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const modules = import.meta.glob<string>(
  ["../**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs,css}", "!../**/*.test.*", "!../**/__tests__/**"],
  { query: "?raw", eager: true, import: "default" },
);
const packageRoot = new URL("../../", import.meta.url);
const appLayer =
  /(?:^|\/)(?:engine|image-editor|template-editor|editor|config|store|i18n)(?:[./]|$)/;
const dependencyFields = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

function getImports(file: string, source: string): string[] {
  if (file.endsWith(".css")) {
    return Array.from(
      source.matchAll(/@(?:import|reference)\s+(?:url\(\s*)?["']([^"']+)["']/g),
      (match) => match[1],
    );
  }

  return ts.preProcessFile(source, true, true).importedFiles.map((file) => file.fileName);
}

function importsOutsidePackage(file: string, specifier: string): boolean {
  if (!specifier.startsWith(".")) return false;
  const target = new URL(specifier, new URL(file, import.meta.url));
  const path = relative(fileURLToPath(packageRoot), fileURLToPath(target));
  return path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path);
}

describe("@editx/ui boundary", () => {
  it("does not import the engine, editors, or app layers", () => {
    const violations = Object.entries(modules).flatMap(([file, source]) =>
      getImports(file, source)
        .filter((specifier) => appLayer.test(specifier) || importsOutsidePackage(file, specifier))
        .map((specifier) => `${file}: ${specifier}`),
    );

    expect(violations).toEqual([]);
  });

  it("does not declare engine, editor, or app-layer dependencies", () => {
    const manifest = JSON.parse(
      readFileSync(new URL("package.json", packageRoot), "utf8"),
    ) as Partial<Record<(typeof dependencyFields)[number], Record<string, string>>>;
    const violations = dependencyFields.flatMap((field) =>
      Object.keys(manifest[field] ?? {})
        .filter((name) => appLayer.test(name))
        .map((name) => `${field}: ${name}`),
    );

    expect(violations).toEqual([]);
  });
});
