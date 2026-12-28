# Editx — Changelog

## 0.1.0-alpha.0

- Restyle the editor shell, dock, panels, contextual controls, and Inspector with the shared
  image-editor visual vocabulary and accessible Lucide icon actions.
- Add the docked Inspector with alignment, transform, opacity, image flip, shape, fill, stroke,
  shadow, and template permission controls.
- Add a responsive editor dock, combined Pages and Layers panel, undoable layer actions,
  a zoom menu, and editor-scoped keyboard shortcuts.
- Add a selection-aware contextual bar for text, shapes, images, and page properties, with
  capability-gated formatting, layout, and block actions.
- Add a page strip with undoable page management and a layers panel synchronized with canvas
  selection.

- Add the F2 Konva canvas shell with loading and normalized initialization-error surfaces.
- Add a top toolbar with zoom percentage/reset, zoom, fit, undo, and redo controls backed by
  engine notifications.
- Add portable shared theme options for React and vanilla mounts, with light defaults and
  customizable semantic colors, radius, and font.
- Preserve the F1 React and vanilla lifecycle: the package owns and disposes the engine, clears
  initial history before readiness, isolates consumer callbacks, and suppresses callbacks after
  unmount or destruction.
- Create the package-owned engine with an empty 1080×1080 page.
- Add a stylesheet entry containing shared UI token mappings and scoped template-editor styles,
  and re-export `EditxEngine`.
