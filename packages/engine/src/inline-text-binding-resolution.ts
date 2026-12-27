import type { TextRun } from "./block";
import { stylesEqual } from "./block/text-run-utils";
import type { TemplateInlineTextSource } from "./inline-text-binding-types";
import { cloneTextRunStyle, distributeStylePattern } from "./template-text-style-pattern";
import type { TemplateVariable } from "./template-variable-types";

export function resolveInlineTextSource(
  source: TemplateInlineTextSource,
  variables: readonly TemplateVariable[],
): TextRun[] {
  const values = new Map(variables.map((variable) => [variable.id, variable]));
  const runs: TextRun[] = [];
  for (const segment of source) {
    const next =
      segment.kind === "literal"
        ? [{ text: segment.text, style: cloneTextRunStyle(segment.style) }]
        : distributeStylePattern(textValue(values.get(segment.variableId)), segment.stylePattern);
    for (const run of next) {
      const previous = runs[runs.length - 1];
      if (previous && stylesEqual(previous.style, run.style)) previous.text += run.text;
      else if (run.text.length > 0)
        runs.push({ text: run.text, style: cloneTextRunStyle(run.style) });
    }
  }
  return runs;
}

function textValue(variable: TemplateVariable | undefined): string {
  return variable?.type === "text" && typeof variable.currentValue === "string"
    ? variable.currentValue
    : "";
}
