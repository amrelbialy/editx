# `@editx/ui`

Shared React controls, design tokens, and utilities. This package does not depend on the engine or either editor.

The package exports Button, IconButton, Input, Slider, SegmentedControl, SwitchField, Select, Separator, Spinner, and Skeleton, plus Dialog, DropdownMenu, Popover, ScrollArea, and Tooltip.

Design controls include ColorPicker, ColorSwatch, ColorPalette, SearchInput, SelectionGrid, CarouselRow, PresetCard, Section, and SliderField. Supply accessible labels and editor-specific handlers via props.

`PresetGallery` displays labeled groups of cards in expandable carousel rows. Pass localized `labels`, a `renderThumbnail` callback, and an `onSelect` callback that receives the selected item. Local search matches both group and item labels; use `searchable={false}` when your catalog source already filters the results.

For embedded UIs, pass a mounted theme container to `PopoverContainerProvider` so DialogContent, DropdownMenuContent, PopoverContent, SelectContent, and TooltipContent render inside it. Without a container, they use Radix's default portal target.

```ts
import { cn, controlBase, focusRing } from "@editx/ui";

const className = cn(controlBase, focusRing, "w-full");
```

Import the shared token stylesheet after Tailwind CSS 4:

```css
@import "tailwindcss";
@import "@editx/ui/styles.css";
```

The stylesheet registers Tailwind tokens and scans the built package for utility classes. It does not set a palette or apply editor resets. Supply theme values such as `--foreground`, `--background`, `--muted`, `--border`, and `--ring` on your own theme container.

Portable light/dark semantic defaults and CSS-variable conversion are available from the package root:

```ts
import { defaultDarkTheme, themeToCssVariables } from "@editx/ui";

const variables = themeToCssVariables(
  { colors: { primary: "rebeccapurple" }, borderRadius: "0.75rem" },
  defaultDarkTheme,
);
```

`ThemeOptions`, `ThemeValues`, and `ThemeColorKey` describe this contract. The conversion is
framework-independent and does not mutate the shared stylesheet. By default,
`themeToCssVariables()` uses `defaultLightTheme`, a `0.5rem` radius, and
`Inter, system-ui, sans-serif`. Its second argument replaces the semantic color defaults; partial
`ThemeOptions.colors` then override them. `defaultDarkTheme` is the provided dark color set.

Image-editor already imports the shared stylesheet through `@editx/image-editor/styles.css`; its consumers do not need to add a separate import.

The root export also provides `focusWithinRing`, `interactiveBase`, `toOpaqueHexColor`, `getColorOpacity`, and `withColorOpacity`. Run `pnpm --filter @editx/ui build` and `pnpm --filter @editx/ui test` from the workspace root.
