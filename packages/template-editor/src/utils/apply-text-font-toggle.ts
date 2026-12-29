import type {
  EditxEngine,
  FontFaceReference,
  TextRunStyle,
  TypefaceDefinition,
} from "@editx/engine";

export interface TypefaceToggleConfig {
  definitions: readonly TypefaceDefinition[];
  fontFaces: readonly FontFaceReference[];
}

export function applyTextFontToggle(
  engine: EditxEngine,
  blockId: number,
  start: number,
  end: number,
  property: "fontWeight" | "fontStyle",
  config: TypefaceToggleConfig,
): void {
  const runs = engine.block.getTextRuns(blockId);
  const current = styleAt(runs, start);
  const target =
    property === "fontWeight"
      ? isBoldFontWeight(current.fontWeight)
        ? "normal"
        : "bold"
      : current.fontStyle === "italic"
        ? "normal"
        : "italic";
  const plans: Array<{
    start: number;
    end: number;
    reference?: FontFaceReference;
  }> = [];
  let hasExactFace = false;
  let offset = 0;

  for (const run of runs) {
    const runStart = offset;
    const runEnd = offset + run.text.length;
    offset = runEnd;
    const segmentStart = Math.max(start, runStart);
    const segmentEnd = Math.min(end, runEnd);
    if (segmentStart >= segmentEnd) continue;
    if (!run.style.fontFace) {
      plans.push({ start: segmentStart, end: segmentEnd });
      continue;
    }
    hasExactFace = true;
    const reference = findUniqueMatchingFace(run.style, property, target, config);
    if (!reference) {
      fallbackToggle(engine, blockId, start, end, property);
      return;
    }
    plans.push({ start: segmentStart, end: segmentEnd, reference });
  }

  if (plans.length === 0 || !hasExactFace) {
    fallbackToggle(engine, blockId, start, end, property);
    return;
  }

  engine.beginBatch();
  try {
    for (const plan of plans) {
      if (plan.reference) {
        engine.block.setTextFontFace(blockId, plan.start, plan.end, plan.reference);
      } else {
        engine.block.setTextStyle(blockId, plan.start, plan.end, { [property]: target });
      }
    }
  } finally {
    engine.endBatch();
  }
}

function findUniqueMatchingFace(
  style: TextRunStyle,
  property: "fontWeight" | "fontStyle",
  target: string,
  config: TypefaceToggleConfig,
): FontFaceReference | undefined {
  const current = style.fontFace;
  if (!current) return undefined;
  const matches = config.fontFaces.filter((reference) => {
    if (reference.sourceId !== current.sourceId || reference.typefaceId !== current.typefaceId) {
      return false;
    }
    const face = findFace(config.definitions, reference);
    if (!face) return false;
    const weight = property === "fontWeight" ? target : (style.fontWeight ?? "normal");
    const fontStyle = property === "fontStyle" ? target : (style.fontStyle ?? "normal");
    return fontWeightsEqual(face.weight, weight) && face.style === fontStyle;
  });
  return matches.length === 1 ? matches[0] : undefined;
}

function findFace(definitions: readonly TypefaceDefinition[], reference: FontFaceReference) {
  return definitions
    .find(
      (definition) =>
        definition.sourceId === reference.sourceId && definition.id === reference.typefaceId,
    )
    ?.faces.find((face) => face.id === reference.faceId);
}

export function isBoldFontWeight(value?: string): boolean {
  return value === "bold" || value === "700";
}

export function fontWeightsEqual(a: string, b: string): boolean {
  return normalizeFontWeight(a) === normalizeFontWeight(b);
}

function normalizeFontWeight(value: string): string {
  if (isBoldFontWeight(value)) return "700";
  return value === "normal" || value === "400" ? "400" : value;
}

function styleAt(
  runs: ReturnType<EditxEngine["block"]["getTextRuns"]>,
  position: number,
): TextRunStyle {
  let offset = 0;
  for (const run of runs) {
    if (offset + run.text.length > position) return run.style;
    offset += run.text.length;
  }
  return runs[0]?.style ?? {};
}

function fallbackToggle(
  engine: EditxEngine,
  blockId: number,
  start: number,
  end: number,
  property: "fontWeight" | "fontStyle",
): void {
  if (property === "fontWeight") engine.block.toggleBoldText(blockId, start, end);
  else engine.block.toggleItalicText(blockId, start, end);
}
