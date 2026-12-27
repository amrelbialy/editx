import type { ReadonlyBlockData, TextRun } from "./block/block.types";
import { FONT_FAMILY, TEXT_RUNS } from "./block/property-keys";
import { getDocumentRootSceneId } from "./document-state";
import type { EngineCore } from "./engine-core";
import { captureRasterExport } from "./raster-export-snapshot";
import type { TemplateVariable } from "./template-variable-types";
import type { FontFaceReference } from "./typeface";
import { fontFaceKey } from "./typeface";

export type TypefaceDependencyScope =
  | { readonly type: "document" }
  | { readonly type: "pages"; readonly pageIds: readonly number[] }
  | { readonly type: "block"; readonly blockId: number };

export type TypefaceDependencyUsage =
  | {
      readonly blockId: number;
      readonly runIndex: number | null;
    }
  | {
      readonly property:
        | `variables/${number}/defaultValue.style.fontFamily`
        | `variables/${number}/currentValue.style.fontFamily`
        | `bindings/${number}/stylePattern/${number}.style.fontFamily`
        | `inlineTextBindings/${number}/source/${number}.style.fontFamily`
        | `inlineTextBindings/${number}/source/${number}/stylePattern/${number}.style.fontFamily`;
      readonly runIndex: number;
    };

export interface AuthoredTypefaceStyle {
  readonly style: TextRun["style"];
  readonly usage: Extract<TypefaceDependencyUsage, { readonly property: string }>;
}

export type TypefaceDependency =
  | {
      readonly type: "exact";
      readonly reference: FontFaceReference;
      readonly family: string;
      readonly usages: readonly TypefaceDependencyUsage[];
    }
  | {
      readonly type: "legacy";
      readonly family: string;
      readonly usages: readonly TypefaceDependencyUsage[];
    };

export type TypefaceDependencyErrorCode = "RESOLUTION_FAILED" | "LOAD_FAILED";

export class TypefaceDependencyError extends Error {
  constructor(
    readonly code: TypefaceDependencyErrorCode,
    readonly dependency: TypefaceDependency,
    message: string,
    readonly cause?: unknown,
  ) {
    super(`Typeface dependency is missing: ${message}`);
    this.name = "TypefaceDependencyError";
  }
}

export type TypefaceDependencyResult =
  | { readonly status: "used"; readonly dependency: TypefaceDependency; readonly fallback?: string }
  | TypefaceMissingDependency;

export interface TypefaceMissingDependency {
  readonly status: "missing";
  readonly dependency: TypefaceDependency;
  readonly error: TypefaceDependencyError;
}

export interface TypefaceDependencyReport {
  readonly dependencies: readonly TypefaceDependency[];
  readonly results: readonly TypefaceDependencyResult[];
  readonly used: readonly TypefaceDependency[];
  readonly missing: readonly TypefaceMissingDependency[];
}

export function collectTypefaceDependencies(
  blocks: Iterable<ReadonlyBlockData>,
  variables: readonly TemplateVariable[] = [],
  authoredStyles: readonly AuthoredTypefaceStyle[] = [],
): TypefaceDependency[] {
  const grouped = new Map<string, TypefaceDependency>();
  for (const block of blocks) {
    if (block.type !== "text") continue;
    const runs = block.properties[TEXT_RUNS] as TextRun[] | undefined;
    if (runs?.length) {
      runs.forEach((run, index) => {
        add(grouped, block.id, index, run.style);
      });
    } else {
      const family = block.properties[FONT_FAMILY];
      if (typeof family === "string" && family) addLegacy(grouped, family, block.id, null);
    }
  }
  variables.forEach((variable, index) => {
    if (variable.type !== "rich-text") return;
    for (const field of ["defaultValue", "currentValue"] as const) {
      variable[field]?.forEach((run, runIndex) => {
        addUsage(grouped, run.style, {
          property: `variables/${index}/${field}.style.fontFamily`,
          runIndex,
        });
      });
    }
  });
  for (const { style, usage } of authoredStyles) addUsage(grouped, style, usage);
  return [...grouped.values()].map((dependency) =>
    Object.freeze({ ...dependency, usages: Object.freeze([...dependency.usages]) }),
  );
}

export function createTypefaceDependencyReporter(
  engine: EngineCore,
): (scope: TypefaceDependencyScope) => Promise<TypefaceDependencyReport> {
  return async (scope) => {
    const sceneId = getDocumentRootSceneId(engine);
    const roots =
      scope.type === "document"
        ? sceneId === null
          ? noDocument()
          : [sceneId]
        : scope.type === "pages"
          ? [...scope.pageIds]
          : [scope.blockId];
    const store = engine._getBlockStore();
    const dependencies = collectTypefaceDependencies(
      captureRasterExport(roots, (id) => store.get(id)).blocks.values(),
    );
    const results = await Promise.all(
      dependencies.map(async (dependency): Promise<TypefaceDependencyResult> => {
        try {
          if (dependency.type === "exact") {
            const lease = await engine.typeface.acquire(dependency.reference);
            lease.release();
            return Object.freeze({
              status: "used" as const,
              dependency,
              ...(lease.fallback ? { fallback: lease.family } : {}),
            });
          }
          await loadLegacyFamily(dependency.family, "BESbswy", true);
          return Object.freeze({ status: "used" as const, dependency });
        } catch (cause) {
          return Object.freeze({
            status: "missing" as const,
            dependency,
            error: new TypefaceDependencyError(
              dependency.type === "exact" ? "RESOLUTION_FAILED" : "LOAD_FAILED",
              dependency,
              cause instanceof Error ? cause.message : "font loading failed",
              cause,
            ),
          });
        }
      }),
    );
    return Object.freeze({
      dependencies: Object.freeze(dependencies),
      results: Object.freeze(results),
      used: Object.freeze(
        results.filter((result) => result.status === "used").map((result) => result.dependency),
      ),
      missing: Object.freeze(
        results.filter(
          (result): result is TypefaceMissingDependency => result.status === "missing",
        ),
      ),
    });
  };
}

export async function loadLegacyFamily(
  family: string,
  text = "BESbswy",
  requireApi = false,
  weight = "normal",
  style = "normal",
): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) {
    if (requireApi) throw new Error("Font loading API is unavailable");
    return;
  }
  const font = `${style} ${weight} 16px ${quoteFamily(family)}`;
  await document.fonts.load(font, text);
  if (!document.fonts.check(font, text)) throw new Error(`Font did not become ready: ${family}`);
}

function add(
  grouped: Map<string, TypefaceDependency>,
  blockId: number,
  runIndex: number,
  style: TextRun["style"],
): void {
  addUsage(grouped, style, { blockId, runIndex });
}

function addUsage(
  grouped: Map<string, TypefaceDependency>,
  style: TextRun["style"],
  usage: TypefaceDependencyUsage,
): void {
  const family = style.fontFamily ?? "Arial";
  if (style.fontFace) {
    const key = `exact\0${fontFaceKey(style.fontFace)}`;
    const dependency = grouped.get(key) ?? {
      type: "exact",
      reference: Object.freeze({ ...style.fontFace }),
      family,
      usages: [],
    };
    (dependency.usages as TypefaceDependencyUsage[]).push(Object.freeze(usage));
    grouped.set(key, dependency);
  } else if ("blockId" in usage) addLegacy(grouped, family, usage.blockId, usage.runIndex);
  else {
    const key = `legacy\0${family}`;
    const dependency = grouped.get(key) ?? { type: "legacy" as const, family, usages: [] };
    (dependency.usages as TypefaceDependencyUsage[]).push(Object.freeze(usage));
    grouped.set(key, dependency);
  }
}

function addLegacy(
  grouped: Map<string, TypefaceDependency>,
  family: string,
  blockId: number,
  runIndex: number | null,
): void {
  const key = `legacy\0${family}`;
  const dependency = grouped.get(key) ?? { type: "legacy", family, usages: [] };
  (dependency.usages as TypefaceDependencyUsage[]).push(Object.freeze({ blockId, runIndex }));
  grouped.set(key, dependency);
}

function quoteFamily(family: string): string {
  return family.includes(",") ? family : JSON.stringify(family);
}

function noDocument(): never {
  throw new Error("Cannot report typeface dependencies: no active document");
}
