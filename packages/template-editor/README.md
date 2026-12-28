# @editx/template-editor

Headless lifecycle scaffold for the Editx template editor SDK.

> **F1 scope:** this alpha creates a package-owned engine and an empty page. It does not yet render
> a canvas, loading/error UI, or editor controls. Those belong to the future F2 editor shell.

## Install

React 19.2 and React DOM 19.2 are peer dependencies:

```bash
pnpm add @editx/template-editor react react-dom
```

## Public exports

| Entry point | Exports |
|---|---|
| `@editx/template-editor` | `TemplateEditor`, the exact `EditxEngine` class from `@editx/engine`, and the `TemplateEditorProps`, `TemplateEditorHandle`, and `TemplateEditorLifecycleOptions` types |
| `@editx/template-editor/vanilla` | `createTemplateEditor` and the `CreateTemplateEditorOptions` and `TemplateEditorInstance` types |
| `@editx/template-editor/styles.css` | Shared theme baseline and scoped template-editor mount styles |

## React

```tsx
import { TemplateEditor } from "@editx/template-editor";
import "@editx/template-editor/styles.css";

export function App() {
  return (
    <TemplateEditor
      className="template-host"
      style={{ minHeight: 480 }}
      onReady={({ engine }) => {
        // The initialized engine is ready for public @editx/engine operations.
        console.info(engine.scene.getCurrentPage());
      }}
      onError={(error) => {
        console.error("Template editor initialization failed", error);
      }}
    />
  );
}
```

`TemplateEditor` renders an empty host `div` and accepts `className` and `style`. Initialization is
asynchronous:

- `onReady` runs once after one empty 1080×1080 page exists and initialization history has been
  cleared, so `canUndo()` and `canRedo()` are initially `false`.
- The engine has no renderer in F1. The host remains visually empty.
- `onError` runs with an `Error` only if engine/page initialization fails. The failed engine is
  disposed before the callback.
- Callbacks run asynchronously. If callback props change while initialization is pending, the
  latest callbacks are used without creating another engine or repeating `onReady`.
- Errors thrown by consumer callbacks are isolated and are not forwarded to `onError`.
- Unmounting before initialization finishes suppresses both callbacks.

The component owns its engine. Unmounting disposes it; consumers should not dispose the exposed
engine themselves.

## Vanilla

```ts
import { createTemplateEditor } from "@editx/template-editor/vanilla";
import "@editx/template-editor/styles.css";

const editor = createTemplateEditor("#editor", {
  onReady: ({ engine }) => {
    // editor.engine now refers to this engine.
    console.info(engine.scene.getCurrentPage());
  },
  onError: (error) => {
    console.error("Template editor initialization failed", error);
  },
});

// Later:
editor.destroy(); // Safe to call more than once.
```

The target can be an `HTMLElement` or a CSS selector. Target validation is synchronous:

- A syntactically invalid selector throws `createTemplateEditor: invalid selector "<selector>".`
- A selector that does not resolve to an HTML element throws
  `createTemplateEditor: target element not found for selector "<selector>".`
- Any other target throws
  `createTemplateEditor: target must be an HTMLElement or CSS selector.`

`editor.engine` is `null` until initialization succeeds. `destroy()` immediately resets it to
`null`, unmounts the React root, and disposes the package-owned engine. Destroying during
initialization suppresses later callbacks. Repeated `destroy()` calls are no-ops. Do not keep using
an engine handle retained from `onReady` after destruction.

## Styles

Import `@editx/template-editor/styles.css` once in your application. It includes the shared
`@editx/ui` stylesheet and applies the `.te-theme` and `.te-mount` baseline to the generated host.
The mount fills its containing block, so give the target or component a height when needed.
