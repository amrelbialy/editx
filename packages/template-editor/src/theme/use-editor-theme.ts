import { type ThemeOptions, themeToCssVariables } from "@editx/ui";
import { type CSSProperties, useMemo } from "react";

export function useEditorTheme(theme: ThemeOptions | undefined) {
  return useMemo(() => themeToCssVariables(theme) as CSSProperties, [theme]);
}
