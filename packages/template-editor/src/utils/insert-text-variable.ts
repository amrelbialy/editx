import type { EditxEngine, TemplateInlineTextSource, TextRun } from "@editx/engine";
import { en } from "../i18n/en";

export interface TextVariableRange {
  from: number;
  to: number;
}

export function insertTextVariable(
  engine: EditxEngine,
  blockId: number,
  range: TextVariableRange,
  variableId: string,
) {
  const { block, template } = engine;
  const { selectable, textEditable, contentReplaceable } = block.getEffectiveCapabilities(blockId);
  if (!selectable || !textEditable || !contentReplaceable)
    throw new Error(en.textBindingUnavailable);
  const runs = block.getTextRuns(blockId);
  const length = runs.reduce((total, run) => total + run.text.length, 0);
  const { from, to } = range;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from || to > length) {
    throw new Error(en.textBindingSelectionChanged);
  }
  const before: TemplateInlineTextSource[number][] = [];
  const after: TemplateInlineTextSource[number][] = [];
  let offset = 0;
  let style: TextRun["style"] = {};
  for (const run of runs) {
    if (offset <= from) style = run.style;
    const prefix = run.text.slice(0, Math.max(0, from - offset));
    const suffix = run.text.slice(Math.max(0, to - offset));
    if (prefix) before.push({ kind: "literal", text: prefix, style: run.style });
    if (suffix) after.push({ kind: "literal", text: suffix, style: run.style });
    offset += run.text.length;
  }
  template.createInlineTextBinding({
    blockId,
    property: "text",
    source: [
      ...before,
      { kind: "variable", variableId, stylePattern: [{ weight: 1, style }] },
      ...after,
    ],
  });
  block.endTextEditing(blockId);
}
