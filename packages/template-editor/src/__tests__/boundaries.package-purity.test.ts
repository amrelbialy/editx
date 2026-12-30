import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const modules = import.meta.glob<string>(
  ["../**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs,css}", "!../**/*.test.*", "!../**/__tests__/**"],
  { query: "?raw", eager: true, import: "default" },
);
const allowedPackages = new Set([
  "@editx/engine",
  "@editx/engine/konva",
  "@editx/ui",
  "@editx/ui/styles.css",
  "lucide-react",
  "react",
  "react-dom/client",
]);

function imports(source: string, css: boolean): string[] {
  if (css) {
    return Array.from(source.matchAll(/@import\s+["']([^"']+)["']/g), (match) => match[1]);
  }
  return ts.preProcessFile(source, true, true).importedFiles.map((file) => file.fileName);
}

describe("@editx/template-editor package boundary", () => {
  it("uses only package-local modules and approved public package roots", () => {
    const violations = Object.entries(modules).flatMap(([file, source]) =>
      imports(source, file.endsWith(".css"))
        .filter(
          (specifier) =>
            specifier.includes("@editx/image-editor") ||
            (specifier.startsWith("@editx/") && !allowedPackages.has(specifier)) ||
            specifier.includes("/engine/src/") ||
            specifier.includes("/ui/src/"),
        )
        .map((specifier) => `${file}: ${specifier}`),
    );

    expect(violations).toEqual([]);
  });

  it("declares only its approved runtime dependencies and React peers", () => {
    const manifest = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };

    expect(Object.keys(manifest.dependencies ?? {}).sort()).toEqual([
      "@editx/engine",
      "@editx/ui",
      "fflate",
      "konva",
      "lucide-react",
      "pdf-lib",
      "pptxgenjs",
    ]);
    expect(Object.keys(manifest.peerDependencies ?? {}).sort()).toEqual(["react", "react-dom"]);
  });

  it("keeps the converter out of the editor's default entry points", () => {
    const violations = Object.entries(modules).flatMap(([file, source]) =>
      file.startsWith("../formats/")
        ? []
        : imports(source, file.endsWith(".css"))
            .filter(
              (specifier) =>
                /(?:^|\/)formats(?:\/|$)/.test(specifier) ||
                specifier === "pptxgenjs" ||
                specifier === "pdf-lib",
            )
            .map((specifier) => `${file}: ${specifier}`),
    );
    expect(violations).toEqual([]);
  });
});
