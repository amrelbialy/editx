# `@editx/ui`

Shared React controls, design tokens, and utilities. This package does not depend on the engine or either editor.

The package exports Button, IconButton, Input, Slider, SegmentedControl, SwitchField, Select, Separator, Spinner, and Skeleton. For embedded UIs, use `PopoverContainerProvider` to keep Select and Tooltip overlays inside your theme container.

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
