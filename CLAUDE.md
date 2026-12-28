# Editx — Project Rules

## Overview

Monorepo for block-based creative editors. Four packages + one demo app.

- **`packages/engine`** — Core block-based engine. Konva 10 renderer, command pattern for undo/redo, EventAPI (Block Lifecycle).
- **`packages/ui`** — Shared React controls, Tailwind style tokens, and UI utilities. No engine or editor dependencies.
- **`packages/image-editor`** — React 19 image editor component. Tailwind CSS 4, Radix UI primitives, Zustand, Lexical for rich text.
- **`packages/template-editor`** — React 19 template editor SDK. Depends only on public engine and UI package roots.
- **`apps/demo`** — Vite dev app that consumes image-editor.

## Commands

```bash
pnpm build # Build all packages (tsc via turborepo)
pnpm dev # Watch mode for all packages
pnpm test # Run all unit tests (Vitest)
pnpm test:coverage # Run tests with V8 coverage
pnpm format # Format all files (Biome)
pnpm lint # Lint all files (Biome)
pnpm check # Format + lint + import sorting in one pass (Biome)
```

### Per-package

```bash
pnpm --filter @editx/engine test
pnpm --filter @editx/ui test
pnpm --filter @editx/image-editor test
pnpm --filter @editx/image-editor test:e2e # Playwright CT (when set up)
```

## Architecture

```
packages/engine → pure TypeScript, no React dependency
packages/ui → shared React controls and style utilities, no engine or editor dependency
packages/image-editor → depends on engine and ui (workspace:*), React 19
packages/template-editor → depends on engine and ui (workspace:*), React 19
apps/demo → depends on image-editor, Vite
```

Toolchain: pnpm 10.23 + turborepo, TypeScript strict, Vitest + happy-dom for tests.

### Architecture boundaries

The one-directional dependency graph above is enforced by automated tests. Violations fail `pnpm test`/CI:

- **Engine stays React-free** — `packages/engine` must not import or depend on `react`/`react-dom`. Enforced by [`packages/engine/src/__tests__/boundaries.react-free.test.ts`](packages/engine/src/__tests__/boundaries.react-free.test.ts) and a Biome `noRestrictedImports` rule scoped to `packages/engine/src/**` in root `biome.json`.
- **Import the engine via its public barrel** — `packages/image-editor` may only reach the engine through `@editx/engine` (or `@editx/engine/konva`), never deep internals or relative reach-arounds. Enforced by [`packages/image-editor/src/__tests__/boundaries.engine-imports.test.ts`](packages/image-editor/src/__tests__/boundaries.engine-imports.test.ts).
- **Template editor stays package-pure** — `packages/template-editor` may depend only on the public engine and UI package roots plus React peers, and must not import image-editor. Enforced by [`packages/template-editor/src/__tests__/boundaries.package-purity.test.ts`](packages/template-editor/src/__tests__/boundaries.package-purity.test.ts).
- **Shared UI stays editor-independent** — `packages/ui` must not depend on or import the engine, an editor, or app-layer config, stores, or i18n. Enforced by [`boundaries.ui-purity.test.ts`](packages/ui/src/__tests__/boundaries.ui-purity.test.ts).
- **UI primitives stay pure** — `packages/image-editor/src/components/ui/` must not import `@editx/engine`, `i18n/`, `config/`, `store/`, or `hooks/`. Enforced by [`packages/image-editor/src/components/ui/__tests__/boundaries.ui-purity.test.ts`](packages/image-editor/src/components/ui/__tests__/boundaries.ui-purity.test.ts).
- **Demo uses only public entry points** — `apps/demo` may import `@editx/image-editor` (root, `/vanilla`, `/element`, `/presets`, `/styles.css`) and the bare `@editx/engine` root barrel (a documented exception: the demo declares it as a direct dependency and `guide-custom-tool.tsx` demonstrates the public engine API), but never deep engine subpaths, deep image-editor `/src` internals, or relative reach-arounds into package source. Enforced by [`apps/demo/src/__tests__/boundaries.demo-imports.test.ts`](apps/demo/src/__tests__/boundaries.demo-imports.test.ts).

## File Style Rules

- **Max 250 lines per file** (components, hooks, utils). Split by concern before adding more code.
- **One React component per file**. Co-located types and small helpers are fine.
- **One concern per hook**. Compose via aggregator hooks.
- **CSS Container Queries** (`@container/editor` + `@3xl/editor:`) over viewport breakpoints or JS detection — the editor must adapt to its own container size, not the viewport.
- **No `console.log` in production code** — use `__EX_PERF` flag for perf instrumentation.

## Coding Conventions

- TypeScript strict, no `any` at public API boundaries.
- **Formatter/Linter**: Biome. Run `pnpm check` before committing.
- CSS: Tailwind utility classes + CSS variables for theming (no CSS-in-JS).
- State: Zustand for UI state, engine commands for document state.
- All document mutations go through the engine command system (undoable).
- Tests: Vitest, co-located test files (`*.test.ts` / `*.test.tsx`).

### Hook ordering inside components

Separate groups with a blank line:

1. `useRef` / refs
2. Custom hooks (`useEngine`, `useCropTool`, etc.)
3. `useState`
4. `useMemo` / `useCallback`
5. `useEffect`

### Component signature

Props on a separate line, destructured on the first line of the body:

```tsx
export const MyComponent: React.FC<MyComponentProps> = (props) => {
 const { label, value, onChange } = props;
 // ...
};
```

### UI component structure (folder-per-component)

```
components/ui/{name}/
 {name}.component.tsx # Implementation
 {name}.types.ts # Props interface (if needed)
 {name}.constants.ts # CVA variants, enums (if needed)
 index.ts # Barrel export
```

Naming follows interaction-based conventions (e.g., `input` not `number-field`, `section` not `panel-section`).

## Design System

Shared UI primitives live in `@editx/ui`; image-editor re-exports them through its local `ui` barrel (`../ui`). The primitives must stay **pure and portable** (no `i18n/`, `engine`, `config/`, or app-hook imports). App concerns (labels, handlers, icons) are injected via props.

**Use primitives, never raw elements:**

- Buttons → `Button`. Icon-only buttons → `IconButton` (tooltip + `aria-label` baked in). **Never** use the native `title` attribute for icon buttons.
- Text/number fields → `Input` (one component; switch behavior with the `type` prop — there is no separate `NumberField`).
- Color inputs → `ColorSwatch` (never hand-roll `<input type="color">` outside `ui/`).
- Tab/option toggles → `SegmentedControl`. Selects → `Select`. Toggles → `SwitchField`.

**Shared style tokens** live in [`@editx/ui`](packages/ui) and are re-exported by the image-editor's local `ui` barrel. Compose them with `cn()`, never re-write the class strings inline:

- `focusRing` — the one focus ring for every interactive control (3px ring + 2px offset).
- `controlBase` — canonical surface for text-like controls (height, border, `bg-muted`, padding, text size).
- `interactiveBase` — cursor/disabled behavior for custom interactive elements.

**Spacing vocabulary** (use these exact tokens for consistency):

| Slot | Token |
|---|---|
| Control height | `h-8` |
| Control padding-x | `px-2` |
| Panel padding | `p-3` |
| Section gap | `gap-3` |
| Row gap | `gap-2` |
| Inline (label/control) | `gap-1.5` |
| Label column | `w-12` |

## Key References

- block-based editor API patterns (for engine API design)
- Scaleflex UI Kit in `temp/ui-kit/` (for UI component naming/structure conventions)
- 
