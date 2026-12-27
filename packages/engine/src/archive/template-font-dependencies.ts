import type { TextRunStyle } from "../block";
import { EDITX_TEMPLATE_KIND, type EditxNativeDocument } from "../document-types";
import {
  type AuthoredTypefaceStyle,
  collectTypefaceDependencies,
  type TypefaceDependency,
} from "../typeface-dependencies";

export function collectDocumentTypefaceDependencies(
  document: EditxNativeDocument,
): TypefaceDependency[] {
  const template = document.kind === EDITX_TEMPLATE_KIND;
  const variables = template && document.schemaVersion !== 1 ? document.variables : [];
  return collectTypefaceDependencies(document.scene.blocks, variables, templateStyles(document));
}

function templateStyles(document: EditxNativeDocument): AuthoredTypefaceStyle[] {
  if (
    document.kind !== EDITX_TEMPLATE_KIND ||
    document.schemaVersion === 1 ||
    document.schemaVersion === 2
  )
    return [];
  const result: AuthoredTypefaceStyle[] = [];
  document.bindings.forEach((binding, bindingIndex) => {
    binding.stylePattern.forEach((segment, patternIndex) => {
      result.push(
        authored(
          segment.style,
          `bindings/${bindingIndex}/stylePattern/${patternIndex}.style.fontFamily`,
        ),
      );
    });
  });
  if (document.schemaVersion !== 4 && document.schemaVersion !== 5) return result;
  document.inlineTextBindings.forEach((binding, bindingIndex) => {
    binding.source.forEach((segment, sourceIndex) => {
      if (segment.kind === "literal") {
        result.push(
          authored(
            segment.style,
            `inlineTextBindings/${bindingIndex}/source/${sourceIndex}.style.fontFamily`,
          ),
        );
        return;
      }
      segment.stylePattern.forEach((pattern, patternIndex) => {
        result.push(
          authored(
            pattern.style,
            `inlineTextBindings/${bindingIndex}/source/${sourceIndex}/stylePattern/${patternIndex}.style.fontFamily`,
          ),
        );
      });
    });
  });
  return result;
}

function authored(
  style: TextRunStyle,
  property: AuthoredTypefaceStyle["usage"]["property"],
): AuthoredTypefaceStyle {
  return { style, usage: { property, runIndex: 0 } };
}
