import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { EditxEngine as Engine } from "@editx/engine";
import { describe, expect, it } from "vitest";
import { EditxEngine, TemplateEditor } from "./index";
import { createTemplateEditor } from "./vanilla";

describe("@editx/template-editor public entries", () => {
  it("re-exports the exact engine class and public runtime APIs", () => {
    expect(EditxEngine).toBe(Engine);
    expect(TemplateEditor).toBeTypeOf("function");
    expect(createTemplateEditor).toBeTypeOf("function");
  });

  it("publishes root, vanilla, and stylesheet exports with build and type entries", () => {
    const manifest = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as {
      exports: Record<string, unknown>;
      main: string;
      module: string;
      types: string;
    };

    expect(Object.keys(manifest.exports)).toEqual([".", "./vanilla", "./styles.css"]);
    expect(manifest.main).toBe("./dist/index.js");
    expect(manifest.module).toBe("./dist/index.js");
    expect(manifest.types).toBe("./dist/index.d.ts");
  });

  it("imports shared styles and scopes its baseline", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(styles).toContain('@import "@editx/ui/styles.css";');
    expect(styles).toContain(".te-theme");
    expect(styles).toContain(".te-mount");
    expect(styles).not.toContain(".ie-theme");
  });
});
