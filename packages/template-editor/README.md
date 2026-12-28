# @editx/template-editor

Alpha React and vanilla template editor SDK with a Konva-backed canvas.

The editor opens on one empty 1080×1080 Konva page. Open **Pages** or **Layers** from the icon dock
for page management or the active page's layers. You can add, switch, duplicate, reorder, and delete pages
without deleting the last page. The canvas also has an **Add page** button. Layers are listed
front to back, including group members, and stay in sync with canvas selection. Layer controls
support visibility, locking, duplication, and deletion; edits go through engine history.

The dock moves to the bottom in narrow editor containers. Only one side panel is open at a time.
The contextual bar follows the selected layer type and exposes text formatting, shape and fill,
image source/crop controls, position, size, rotation, opacity, ordering, grouping, and layer
actions where the engine supports them. With no layer selected it exposes page background and
dimensions. Like the image editor properties toolbar, it stays compact and groups detailed
controls into popovers. Engine capability restrictions disable controls and are explained beside
the bar.
The trailing **Advanced** button opens the side-panel Inspector. Select one layer to edit alignment,
transform, opacity, image flip, shape geometry, fill, stroke, shadow, and template permissions.
Controls are limited by the selected layer's capabilities; parent restrictions still apply even
if the layer allows an action.
Document and Save are placeholders for later increments.

When adding controls, compare the image editor's layout and interactions first. Keep primary
actions on one compact row, move detailed controls into popovers or panels, and flag intentional
differences and duplicated behavior. In browser tests, open popovers from the toolbar, then
find their portaled contents from the mounted editor root or page, not inside the toolbar.
Verify the edit through the engine and check the toolbar in a narrow editor container.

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
notifications. Open the Zoom menu for presets, zoom in/out, and fit-to-page actions. While focus
is in the editor (outside editable fields and menus), use Ctrl/Command+Z to undo, Ctrl/Command+Shift+Z
or Ctrl/Command+Y to redo, Ctrl/Command+D to duplicate selected layers, Delete/Backspace to delete
them, `+`/`-` to zoom, and `0` to fit the page.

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
the Pages section and color buttons to try undoable page edits. This route is development-only.
