export const themeColorKeys = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
] as const;

export type ThemeColorKey = (typeof themeColorKeys)[number];
export type ThemeValues = Readonly<Record<ThemeColorKey, string>>;

export interface ThemeOptions {
  colors?: Partial<Record<ThemeColorKey, string>>;
  borderRadius?: string;
  fontFamily?: string;
}

export const defaultLightTheme: ThemeValues = {
  background: "hsl(210 40% 98%)",
  foreground: "hsl(222 47% 11%)",
  card: "hsl(0 0% 100%)",
  "card-foreground": "hsl(222 47% 11%)",
  popover: "hsl(0 0% 100%)",
  "popover-foreground": "hsl(222 47% 11%)",
  primary: "hsl(217 91% 60%)",
  "primary-foreground": "hsl(0 0% 100%)",
  secondary: "hsl(214 32% 91%)",
  "secondary-foreground": "hsl(215 19% 35%)",
  muted: "hsl(210 40% 96%)",
  "muted-foreground": "hsl(215 16% 47%)",
  accent: "hsl(217 60% 93%)",
  "accent-foreground": "hsl(217 91% 40%)",
  destructive: "hsl(0 84% 60%)",
  "destructive-foreground": "hsl(0 0% 100%)",
  border: "hsl(214 32% 91%)",
  input: "hsl(214 32% 91%)",
  ring: "hsl(217 91% 60%)",
  "chart-1": "hsl(217 91% 60%)",
  "chart-2": "hsl(160 84% 39%)",
  "chart-3": "hsl(38 92% 50%)",
  "chart-4": "hsl(258 90% 66%)",
  "chart-5": "hsl(330 81% 60%)",
  sidebar: "hsl(0 0% 100%)",
  "sidebar-foreground": "hsl(217 33% 17%)",
  "sidebar-primary": "hsl(217 91% 60%)",
  "sidebar-primary-foreground": "hsl(0 0% 100%)",
  "sidebar-accent": "hsl(210 40% 96%)",
  "sidebar-accent-foreground": "hsl(217 91% 60%)",
  "sidebar-border": "hsl(214 32% 91%)",
  "sidebar-ring": "hsl(217 91% 60%)",
};

export const defaultDarkTheme: ThemeValues = {
  ...defaultLightTheme,
  background: "hsl(240 10% 4%)",
  foreground: "hsl(210 40% 98%)",
  card: "hsl(240 6% 10%)",
  "card-foreground": "hsl(210 40% 98%)",
  popover: "hsl(240 6% 10%)",
  "popover-foreground": "hsl(210 40% 98%)",
  secondary: "hsl(240 4% 16%)",
  "secondary-foreground": "hsl(240 5% 65%)",
  muted: "hsl(240 4% 16%)",
  "muted-foreground": "hsl(240 5% 65%)",
  accent: "hsl(217 50% 22%)",
  "accent-foreground": "hsl(217 80% 75%)",
  destructive: "hsl(0 63% 31%)",
  border: "hsl(240 4% 16%)",
  input: "hsl(240 4% 16%)",
  sidebar: "hsl(240 10% 4%)",
  "sidebar-foreground": "hsl(210 40% 96%)",
  "sidebar-accent": "hsl(217 33% 17%)",
  "sidebar-border": "hsl(240 4% 16%)",
};

export function themeToCssVariables(
  theme: ThemeOptions = {},
  defaults: ThemeValues = defaultLightTheme,
): Record<string, string> {
  const colors = { ...defaults, ...theme.colors };
  const variables = Object.fromEntries(
    themeColorKeys.map((key) => [`--${key}`, colors[key]]),
  ) as Record<string, string>;
  variables["--radius"] = theme.borderRadius ?? "0.5rem";
  variables["--font-sans"] = theme.fontFamily ?? "Inter, system-ui, sans-serif";
  return variables;
}
