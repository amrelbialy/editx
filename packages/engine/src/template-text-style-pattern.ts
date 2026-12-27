import type { TextRun, TextRunStyle } from "./block";
import { stylesEqual } from "./block/text-run-utils";
import type {
  TemplateTextStylePattern,
  TemplateTextStylePatternSegment,
} from "./template-binding-types";

export function cloneTextRunStyle(style: TextRunStyle): TextRunStyle {
  const cloned: TextRunStyle = {
    ...style,
    ...(style.fontFace ? { fontFace: { ...style.fontFace } } : {}),
    ...(style.backgroundPadding ? { backgroundPadding: { ...style.backgroundPadding } } : {}),
    ...(style.fillGradient
      ? {
          fillGradient: {
            ...style.fillGradient,
            stops: style.fillGradient.stops.map((stop) => ({ ...stop })),
          },
        }
      : {}),
    ...(style.textStrokeGradient
      ? {
          textStrokeGradient: {
            ...style.textStrokeGradient,
            stops: style.textStrokeGradient.stops.map((stop) => ({ ...stop })),
          },
        }
      : {}),
  };
  if (cloned.fontFace) Object.freeze(cloned.fontFace);
  if (cloned.backgroundPadding) Object.freeze(cloned.backgroundPadding);
  for (const gradient of [cloned.fillGradient, cloned.textStrokeGradient]) {
    if (!gradient) continue;
    for (const stop of gradient.stops) Object.freeze(stop);
    Object.freeze(gradient.stops);
    Object.freeze(gradient);
  }
  return Object.freeze(cloned);
}

export function cloneStylePattern(pattern: TemplateTextStylePattern): TemplateTextStylePattern {
  return Object.freeze(
    pattern.map((segment) =>
      Object.freeze({ weight: segment.weight, style: cloneTextRunStyle(segment.style) }),
    ),
  );
}

export function captureStylePattern(runs: readonly TextRun[]): TemplateTextStylePattern {
  const segments: Array<{ weight: number; style: TextRunStyle }> = [];
  for (const run of runs) {
    if (run.text.length === 0) continue;
    const previous = segments[segments.length - 1];
    if (previous && stylesEqual(previous.style, run.style)) previous.weight += run.text.length;
    else segments.push({ weight: run.text.length, style: run.style });
  }
  if (segments.length === 0) return cloneStylePattern([{ weight: 1, style: {} }]);
  const divisor = segments.reduce((value, segment) => gcd(value, segment.weight), 0);
  return cloneStylePattern(
    segments.map((segment) => ({
      weight: segment.weight / divisor,
      style: segment.style,
    })),
  );
}

export function normalizeStylePattern(
  segments: readonly TemplateTextStylePatternSegment[],
): TemplateTextStylePattern {
  const merged: Array<{ weight: bigint; style: TextRunStyle }> = [];
  for (const segment of segments) {
    const previous = merged[merged.length - 1];
    if (previous && stylesEqual(previous.style, segment.style))
      previous.weight += BigInt(segment.weight);
    else merged.push({ weight: BigInt(segment.weight), style: segment.style });
  }
  const divisor = merged.reduce((value, segment) => gcdBigInt(value, segment.weight), 0n);
  return cloneStylePattern(
    merged.map((segment) => {
      const weight = segment.weight / divisor;
      if (weight > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new RangeError("Normalized style pattern weight exceeds Number.MAX_SAFE_INTEGER");
      }
      return { weight: Number(weight), style: segment.style };
    }),
  );
}

export function distributeStylePattern(text: string, pattern: TemplateTextStylePattern): TextRun[] {
  if (text.length === 0) return [];
  const total = pattern.reduce((value, segment) => value + BigInt(segment.weight), 0n);
  const length = BigInt(text.length);
  const allocations = pattern.map((segment, index) => {
    const product = length * BigInt(segment.weight);
    return { index, length: Number(product / total), remainder: product % total };
  });
  const remaining = text.length - allocations.reduce((sum, item) => sum + item.length, 0);
  const ranked = [...allocations].sort((left, right) =>
    left.remainder === right.remainder
      ? left.index - right.index
      : left.remainder > right.remainder
        ? -1
        : 1,
  );
  for (let index = 0; index < remaining; index++) ranked[index].length++;
  let offset = 0;
  const runs: TextRun[] = [];
  for (const allocation of allocations) {
    if (allocation.length === 0) continue;
    const next = offset + allocation.length;
    runs.push({
      text: text.slice(offset, next),
      style: cloneTextRunStyle(pattern[allocation.index].style),
    });
    offset = next;
  }
  return runs;
}

function gcd(left: number, right: number): number {
  while (right !== 0) [left, right] = [right, left % right];
  return left;
}

function gcdBigInt(left: bigint, right: bigint): bigint {
  while (right !== 0n) [left, right] = [right, left % right];
  return left;
}
