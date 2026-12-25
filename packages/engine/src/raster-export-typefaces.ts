import type { BlockData, TextRun } from "./block/block.types";
import { FONT_FAMILY, OPACITY, TEXT_CONTENT, TEXT_RUNS, VISIBLE } from "./block/property-keys";
import type { RasterExportSnapshot } from "./raster-export-snapshot";
import type { FontFaceLease, FontFaceReference } from "./typeface";
import { fontFaceKey } from "./typeface";
import { loadLegacyFamily } from "./typeface-dependencies";

export async function pinRasterTypefaces(
  snapshot: RasterExportSnapshot,
  acquire: (reference: FontFaceReference) => Promise<FontFaceLease>,
): Promise<{ readonly snapshot: RasterExportSnapshot; release(): void }> {
  const usages = renderingTextRuns(snapshot);
  const exact = new Map<string, FontFaceReference>();
  const legacy = new Map<string, { family: string; weight: string; style: string; text: string }>();
  for (const { run } of usages) {
    if (run.style.fontFace) exact.set(fontFaceKey(run.style.fontFace), run.style.fontFace);
    else {
      const family = run.style.fontFamily ?? "Arial";
      const weight = run.style.fontWeight ?? "normal";
      const style = run.style.fontStyle ?? "normal";
      const key = `${family}\0${weight}\0${style}`;
      const current = legacy.get(key);
      if (current) current.text += run.text;
      else legacy.set(key, { family, weight, style, text: run.text });
    }
  }
  const leases: FontFaceLease[] = [];
  try {
    const references = [...exact.values()];
    const settled = await Promise.allSettled(references.map((reference) => acquire(reference)));
    for (const result of settled) {
      if (result.status === "fulfilled") leases.push(result.value);
    }
    const failed = settled.find(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    if (failed) throw failed.reason;
    const loaded = settled.map((result) => (result as PromiseFulfilledResult<FontFaceLease>).value);
    await Promise.all(
      [...legacy.values()].map(({ family, weight, style, text }) =>
        loadLegacyFamily(family, text, false, weight, style),
      ),
    );
    const families = new Map(
      references.map((reference, index) => [fontFaceKey(reference), loaded[index].family]),
    );
    const blocks = new Map<number, BlockData>();
    for (const [id, block] of snapshot.blocks) {
      if (block.type !== "text") {
        blocks.set(id, block);
        continue;
      }
      const properties = { ...block.properties };
      const runs = properties[TEXT_RUNS] as TextRun[] | undefined;
      if (runs) {
        properties[TEXT_RUNS] = runs.map((run) => ({
          text: run.text,
          style: {
            ...run.style,
            ...(run.style.fontFace
              ? {
                  fontFamily: families.get(fontFaceKey(run.style.fontFace)) ?? run.style.fontFamily,
                }
              : {}),
          },
        }));
      }
      blocks.set(id, Object.freeze({ ...block, properties: Object.freeze(properties) }));
    }
    return Object.freeze({
      snapshot: Object.freeze({ rootIds: snapshot.rootIds, blocks }),
      release: () => {
        while (leases.length) leases.pop()!.release();
      },
    });
  } catch (error) {
    while (leases.length) leases.pop()!.release();
    throw error;
  }
}

export function hasExactRasterTypefaces(snapshot: RasterExportSnapshot): boolean {
  return renderingTextRuns(snapshot).some(({ run }) => run.style.fontFace !== undefined);
}

export function hasRasterTypefaces(snapshot: RasterExportSnapshot): boolean {
  return renderingTextRuns(snapshot).length > 0;
}

function renderingTextRuns(snapshot: RasterExportSnapshot): { run: TextRun }[] {
  const result: { run: TextRun }[] = [];
  const seen = new Set<number>();
  const visit = (id: number): void => {
    if (seen.has(id)) return;
    seen.add(id);
    const block = snapshot.blocks.get(id);
    if (!block || block.properties[VISIBLE] === false || block.properties[OPACITY] === 0) return;
    if (block.type === "text") {
      const runs = block.properties[TEXT_RUNS] as TextRun[] | undefined;
      if (runs?.length) result.push(...runs.filter((run) => run.text).map((run) => ({ run })));
      else {
        const family = block.properties[FONT_FAMILY];
        const text = block.properties[TEXT_CONTENT];
        result.push({
          run: {
            text: typeof text === "string" ? text : "",
            style: { fontFamily: typeof family === "string" ? family : "Arial" },
          },
        });
      }
    }
    for (const childId of block.children) visit(childId);
  };
  for (const rootId of snapshot.rootIds) visit(rootId);
  return result;
}
