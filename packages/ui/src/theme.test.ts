import { describe, expect, it } from "vitest";
import { defaultDarkTheme, defaultLightTheme, themeColorKeys, themeToCssVariables } from "./theme";

describe("shared theme", () => {
  it("provides complete portable light and dark semantic defaults", () => {
    expect(Object.keys(defaultLightTheme)).toEqual([...themeColorKeys]);
    expect(Object.keys(defaultDarkTheme)).toEqual([...themeColorKeys]);
  });

  it("converts defaults and overrides to CSS variables", () => {
    const variables = themeToCssVariables({
      colors: { primary: "rebeccapurple" },
      borderRadius: "1rem",
      fontFamily: "system-ui",
    });

    expect(variables["--background"]).toBe(defaultLightTheme.background);
    expect(variables["--primary"]).toBe("rebeccapurple");
    expect(variables["--radius"]).toBe("1rem");
    expect(variables["--font-sans"]).toBe("system-ui");
  });
});
