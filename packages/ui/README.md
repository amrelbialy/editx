# `@editx/ui`

Shared design tokens and utilities for Editx editors. The package is independent of the engine and editors; it does not include React components yet.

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
