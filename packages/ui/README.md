# `@editx/ui`

Shared React controls, design tokens, and utilities. This package does not depend on the engine or either editor.

The package exports Button, IconButton, Input, Slider, SegmentedControl, SwitchField, Select, Separator, Spinner, and Skeleton, plus Dialog, DropdownMenu, Popover, ScrollArea, and Tooltip.

Design controls include ColorPicker, ColorSwatch, ColorPalette, SearchInput, SelectionGrid, CarouselRow, PresetCard, Section, and SliderField. Supply accessible labels and editor-specific handlers via props.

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

Image-editor already imports the shared stylesheet through `@editx/image-editor/styles.css`; its consumers do not need to add a separate import.

The root export also provides `focusWithinRing`, `interactiveBase`, `toOpaqueHexColor`, `getColorOpacity`, and `withColorOpacity`. Run `pnpm --filter @editx/ui build` and `pnpm --filter @editx/ui test` from the workspace root.
