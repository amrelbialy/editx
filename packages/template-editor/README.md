# @editx/template-editor

Alpha React and vanilla template editor SDK with a Konva-backed canvas.

The editor opens on one empty 1080×1080 Konva page. The page strip switches the canvas to the
active page and lets you add, duplicate, reorder, and delete pages. Page edits are undoable;
the strip keeps at least one page. The Layers panel lists the active page's artwork from front to
back, including nested group members. Selecting a layer updates engine selection, and canvas
selection updates the panel.

## Install

React 19.2 and React DOM 19.2 are peer dependencies. Konva is installed as a runtime dependency.

```bash
pnpm add @editx/template-editor react react-dom
```

Import the package stylesheet once and give the editor a height:

```css
@import "tailwindcss";
@import "@editx/template-editor/styles.css";
```

## React

```tsx
import { TemplateEditor } from "@editx/template-editor";
import "@editx/template-editor/styles.css";

export function App() {
  return (
    <TemplateEditor
      style={{ minHeight: 480 }}
      theme={{
        colors: { primary: "rebeccapurple" },
        borderRadius: "0.75rem",
      }}
      onReady={({ engine }) => {
        console.info(engine.scene.getCurrentPage());
      }}
      onError={(error) => {
        console.error("Template editor initialization failed", error);
      }}
    />
  );
}
```

`onReady` runs after the renderer and initial page are initialized and history is cleared.
Consequently, undo and redo are initially unavailable. The zoom percentage follows engine zoom
notifications; its button resets zoom, while the adjacent controls zoom in, zoom out, or fit the
page. All toolbar controls are unavailable until initialization succeeds, and undo/redo availability
continues to follow engine history.

The component preserves the F1 lifecycle contract:

- It creates and owns the engine. Do not dispose the engine received by `onReady`; unmounting
  disposes it exactly once, and retained handles must not be used afterward.
- Changing callback props does not recreate the engine or repeat `onReady`. The latest callback is
  used while initialization is pending.
- Initialization failures are normalized to `Error`, shown in the error surface, and passed to
  `onError`. A failed engine is disposed before the callback.
- Consumer callback errors are isolated. Unmounting while initialization is pending suppresses
  late callbacks and disposes any late engine result.

The Konva canvas owns its viewport sizing. It can initialize in a zero-sized or hidden container
and will fit when the engine's existing resize observer later sees a visible size.

## Vanilla

```ts
import { createTemplateEditor } from "@editx/template-editor/vanilla";
import "@editx/template-editor/styles.css";

const editor = createTemplateEditor("#editor", {
  theme: { colors: { primary: "rebeccapurple" } },
  onReady: ({ engine }) => console.info(engine.scene.getCurrentPage()),
});

editor.engine; // null until ready
editor.destroy(); // Idempotent; engine becomes null immediately
```

The target can be an `HTMLElement` or a CSS selector. Invalid selectors, missing targets, and
non-element targets throw synchronously. `destroy()` unmounts React; lifecycle cleanup owns engine
disposal, including when initialization is pending. Repeated calls are no-ops. Do not use an engine
handle retained from `onReady` after destruction.

## Theme contract

`theme` accepts shared `ThemeOptions` from `@editx/ui`: optional semantic `colors`,
`borderRadius`, and `fontFamily`. Missing colors use `defaultLightTheme`; the other defaults are
`0.5rem` and `Inter, system-ui, sans-serif`. Pass partial color overrides, or pass
`defaultDarkTheme` as `colors` for the shared dark palette. The related `ThemeColorKey`,
`ThemeValues`, and `ThemeOptions` types are re-exported from this package. `@editx/ui` exports both
default palettes and `themeToCssVariables` for other portable UI surfaces.

The shared `@editx/ui/styles.css` remains a token mapping only. Template-editor resets and layout
are scoped to `.te-theme` and `.te-mount`. The template-editor stylesheet imports the shared UI
stylesheet, so consumers should not import `@editx/ui/styles.css` separately.

## Public exports

| Entry point | Exports |
|---|---|
| `@editx/template-editor` | `TemplateEditor`, `EditxEngine`, component/lifecycle types, and shared theme types |
| `@editx/template-editor/vanilla` | `createTemplateEditor`, `CreateTemplateEditorOptions`, and `TemplateEditorInstance` |
| `@editx/template-editor/styles.css` | Shared token mappings and scoped template-editor styles |

## Local preview

Run `pnpm --filter demo dev` from the workspace root and open
<http://localhost:4000/playground/template-editor>. Add a text layer to try selection, or use
the page strip and color buttons to try undoable page edits. This route is development-only.
