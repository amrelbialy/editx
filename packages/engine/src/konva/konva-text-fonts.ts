import type { TextRun } from "../block/block.types";
import type { RuntimeTypefaceResolver } from "../render-adapter";

export function resolveCanvasTextFonts(
  authored: TextRun[],
  previous: TextRun[],
  resolveTypeface: RuntimeTypefaceResolver,
): { runs: TextRun[]; loading: boolean } {
  let loading = false;
  const failed = new Set<TextRun>();
  const resolved = authored.map((run) => {
    if (!run.style.fontFace) return run;
    let status: "loading" | "error" | undefined;
    const fontFamily = resolveTypeface(
      run.style.fontFace,
      run.style.fontFamily ?? "Arial",
      (value) => {
        status = value;
      },
    );
    const result = { ...run, style: { ...run.style, fontFamily } };
    if (status === "loading") loading = true;
    if (status === "error") failed.add(result);
    return result;
  });

  if (
    (!loading && !failed.size) ||
    !previous.length ||
    plainText(previous) !== plainText(authored)
  ) {
    return { runs: resolved, loading };
  }

  // Apply new non-font styles immediately, but keep the painted typography
  // until pending faces settle. Run boundaries can differ after range styling.
  const runs: TextRun[] = [];
  let index = 0;
  let offset = 0;
  for (const run of resolved) {
    if (!loading && !failed.has(run)) runs.push(run);
    let start = 0;
    while (start < run.text.length) {
      const old = previous[index];
      const length = Math.min(run.text.length - start, old.text.length - offset);
      if (length && (loading || failed.has(run))) {
        const { fontFamily, fontWeight, fontStyle, fontFace } = old.style;
        runs.push({
          text: run.text.slice(start, start + length),
          style: { ...run.style, fontFamily, fontWeight, fontStyle, fontFace },
        });
      }
      start += length;
      offset += length;
      if (offset === old.text.length) {
        index++;
        offset = 0;
      }
    }
  }
  return { runs, loading };
}

function plainText(runs: TextRun[]): string {
  return runs.map(({ text }) => text).join("");
}
